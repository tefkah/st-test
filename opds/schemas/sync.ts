/**
 * one command to (re)build the schema layer from the canonical OPDS/Readium
 * sources. given the root URLs below it:
 *   1. crawls the full transitive `$ref` closure over the network
 *   2. vendors every schema under `vendor/<host>/<path>` (committed, so normal
 *      builds stay offline)
 *   3. generates `registry.generated.ts` (every schema) + `roots.generated.ts`
 *   4. regenerates `../types/feed.ts` via json-schema-to-typescript, resolving
 *      refs offline from the vendored set, and patches the known broken output
 *
 * run with `yarn schemas:sync`. nothing here is hand-maintained: to support a
 * new OPDS schema, add its URL to ROOTS (or let an existing root $ref it) and
 * re-run.
 */
import { mkdir, rm, writeFile } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"

import $RefParser from "@apidevtools/json-schema-ref-parser"
import { type JSONSchema, compile } from "json-schema-to-typescript"

const HERE = dirname(fileURLToPath(import.meta.url))
const VENDOR = join(HERE, "vendor")
const TYPES = join(HERE, "..", "types")

/** the only hand-maintained input: entry-point schemas. */
const ROOTS = {
  feed: "https://specs.opds.io/schema/feed.schema.json",
  authentication: "https://drafts.opds.io/schema/authentication.schema.json",
  progression: "https://drafts.opds.io/schema/progression.schema.json",
} as const

/** a schema document keyed by the URL it was fetched from. */
type Docs = Map<string, Record<string, unknown>>

const stripHash = (url: string): string => url.replace(/#.*$/, "")

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** fetches JSON with a few retries, so a transient network blip doesn't abort
 * the whole crawl. */
const fetchJson = async (url: string): Promise<Record<string, unknown>> => {
  let lastError: unknown
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      return JSON.parse(await res.text()) as Record<string, unknown>
    } catch (error) {
      lastError = error
      await sleep(250 * (attempt + 1))
    }
  }
  throw new Error(`fetch ${url} failed: ${String(lastError)}`)
}

/** rewrites every non-fragment `$ref` in place to an absolute URL. */
const normalizeRefs = (node: unknown, baseUrl: string): void => {
  if (Array.isArray(node)) {
    for (const v of node) normalizeRefs(v, baseUrl)
    return
  }
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>
    for (const [k, v] of Object.entries(obj)) {
      if (k === "$ref" && typeof v === "string" && !v.startsWith("#")) {
        obj[k] = new URL(v, baseUrl).toString()
      } else {
        normalizeRefs(v, baseUrl)
      }
    }
  }
}

/**
 * drops keys sitting next to a `$ref` (draft-07 ignores them). without this,
 * a `{ description, $ref }` dereferences to a different object identity than a
 * bare `{ $ref }` to the same URL, so json2ts emits duplicate named types.
 * applied only to the type-generation copy; the vendored files stay pristine.
 */
const bareRefs = (node: unknown): void => {
  if (Array.isArray(node)) {
    for (const v of node) bareRefs(v)
    return
  }
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>
    if (typeof obj.$ref === "string") {
      for (const k of Object.keys(obj)) if (k !== "$ref") delete obj[k]
      return
    }
    for (const v of Object.values(obj)) bareRefs(v)
  }
}

/**
 * loosens a typed `additionalProperties` (eg `{ $ref: subcollection }`) to
 * `true` wherever it sits alongside named `properties`. json2ts would otherwise
 * emit `[k: string]: CoreCollectionModel`, an index signature the sibling
 * properties don't satisfy (TS2411). applied only to the type-generation copy;
 * AJV still enforces the real constraint from the pristine vendored files.
 */
const loosenTypedAdditionalProps = (node: unknown): void => {
  if (Array.isArray(node)) {
    for (const v of node) loosenTypedAdditionalProps(v)
    return
  }
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>
    const ap = obj.additionalProperties
    if (obj.properties && ap !== null && typeof ap === "object") {
      obj.additionalProperties = true
    }
    for (const v of Object.values(obj)) loosenTypedAdditionalProps(v)
  }
}

const collectRefs = (node: unknown, acc: Set<string>): void => {
  if (Array.isArray(node)) {
    for (const v of node) collectRefs(v, acc)
    return
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") acc.add(v)
      else collectRefs(v, acc)
    }
  }
}

/** BFS the `$ref` closure starting from the roots. refs are normalized so every
 * fetched doc carries only absolute refs. */
const crawl = async (): Promise<Docs> => {
  const docs: Docs = new Map()
  const seen = new Set<string>()
  const queue = Object.values(ROOTS).map(stripHash)

  while (queue.length > 0) {
    const url = queue.shift()
    if (!url || seen.has(url)) continue
    seen.add(url)

    const json = await fetchJson(url)

    const refs = new Set<string>()
    collectRefs(json, refs)
    for (const ref of refs) {
      if (ref.startsWith("#")) continue
      const abs = stripHash(new URL(ref, url).toString())
      if (!seen.has(abs)) queue.push(abs)
    }

    normalizeRefs(json, url)
    docs.set(url, json)
  }

  return docs
}

const vendorPathFor = (url: string): string => {
  const u = new URL(url)
  return join(VENDOR, u.host, u.pathname)
}

const writeVendor = async (docs: Docs): Promise<void> => {
  await rm(VENDOR, { recursive: true, force: true })
  for (const [url, json] of docs) {
    const p = vendorPathFor(url)
    await mkdir(dirname(p), { recursive: true })
    await writeFile(p, `${JSON.stringify(json, null, 2)}\n`)
  }
}

const importPathFor = (url: string): string => {
  const rel = relative(HERE, vendorPathFor(url)).split(sep).join("/")
  return rel.startsWith(".") ? rel : `./${rel}`
}

/** writes registry.generated.ts: a static import of every vendored schema so a
 * bundler can inline them for the live `./validate/ajv` export. */
const writeRegistry = async (docs: Docs): Promise<void> => {
  const urls = [...docs.keys()].sort()
  const imports = urls.map(
    (url, i) =>
      `import schema${i} from "${importPathFor(url)}" with { type: "json" }`,
  )
  const list = urls.map((_, i) => `  schema${i},`).join("\n")
  const body = [
    "// GENERATED by schemas/sync.ts. do not edit.",
    "/* eslint-disable */",
    'import type { AnySchemaObject } from "ajv"',
    "",
    ...imports,
    "",
    `export const allSchemas: AnySchemaObject[] = [\n${list}\n]`,
    "",
  ].join("\n")
  await writeFile(join(HERE, "registry.generated.ts"), body)
}

/** writes roots.generated.ts: logical name -> root schema $id (the AJV key). */
const writeRoots = async (docs: Docs): Promise<void> => {
  const entries = Object.entries(ROOTS).map(([name, url]) => {
    const id = (docs.get(stripHash(url))?.$id as string | undefined) ?? url
    return `  ${name}: ${JSON.stringify(id)},`
  })
  const body = [
    "// GENERATED by schemas/sync.ts. do not edit.",
    "export const roots = {",
    ...entries,
    "} as const",
    "",
  ].join("\n")
  await writeFile(join(HERE, "roots.generated.ts"), body)
}

/**
 * json-schema-to-typescript emits `{ [k: string]: unknown } & T` for nodes that
 * mix an open object with a concrete `T` (string/tuple), an unsatisfiable
 * intersection (eg `published`, availability `since`/`until`, `images`). the
 * open-object half carries no information, so we drop it.
 */
const ANY_OBJECT = String.raw`\{\s*\[k: string\]: unknown;?\s*\}`

const patchGenerated = (ts: string): string =>
  ts
    // ( | {..any..} | {..any..} ) & string  -> string
    .replace(
      new RegExp(String.raw`\(\s*(?:\|\s*${ANY_OBJECT}\s*)+\)\s*&\s*`, "g"),
      "",
    )
    // { [k: string]: unknown }[] & [tuple]  -> [tuple]
    .replace(new RegExp(String.raw`${ANY_OBJECT}\[\]\s*&\s*`, "g"), "")
    // { [k: string]: unknown } & T  -> T
    .replace(new RegExp(String.raw`${ANY_OBJECT}\s*&\s*`, "g"), "")

/** in-memory ref-parser resolver that serves the vendored schemas by URL. */
const offlineResolver = (docs: Docs) => {
  const byKey = new Map<string, Record<string, unknown>>()
  for (const [url, json] of docs) {
    byKey.set(stripHash(url), json)
    const id = json.$id
    if (typeof id === "string") byKey.set(stripHash(id), json)
  }
  return {
    order: 1,
    canRead: /^https?:\/\//i,
    read: (file: { url: string }) => {
      const schema = byKey.get(stripHash(file.url))
      if (!schema) throw new Error(`no vendored schema for ${file.url}`)
      return JSON.stringify(schema)
    },
  }
}

const BANNER = `/* eslint-disable */
/**
 * GENERATED by schemas/sync.ts from the OPDS/Readium JSON Schemas.
 * DO NOT EDIT BY HAND. run \`yarn schemas:sync\` to regenerate.
 */`

const writeTypes = async (docs: Docs): Promise<void> => {
  // type-generation copy with $ref siblings stripped (see bareRefs).
  const typegenDocs: Docs = new Map()
  for (const [url, json] of docs) {
    const clone = structuredClone(json)
    bareRefs(clone)
    loosenTypedAdditionalProps(clone)
    typegenDocs.set(url, clone)
  }

  const resolver = offlineResolver(typegenDocs)
  const root = typegenDocs.get(stripHash(ROOTS.feed))
  if (!root) throw new Error("feed root missing after crawl")

  // fully inline the closure first: every $ref to the same URL collapses to one
  // shared object, so json2ts dedupes them into a single named type (otherwise
  // feed-metadata, referenced from metadata/facets/groups, emits duplicates).
  const bundled = (await $RefParser.dereference(structuredClone(root), {
    resolve: { http: resolver, file: false },
  })) as JSONSchema

  const ts = await compile(bundled, "OPDSFeed", {
    bannerComment: BANNER,
    $refOptions: { resolve: { http: resolver, file: false } },
  })
  await writeFile(join(TYPES, "feed.ts"), patchGenerated(ts))
}

const main = async (): Promise<void> => {
  console.log("crawling schema closure…")
  const docs = await crawl()
  console.log(`fetched ${docs.size} schemas`)

  await writeVendor(docs)
  await writeRegistry(docs)
  await writeRoots(docs)
  await writeTypes(docs)
  console.log(
    "vendor/, registry.generated.ts, roots.generated.ts, types/feed.ts written",
  )
}

await main()

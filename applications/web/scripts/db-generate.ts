/* eslint-disable no-console */
import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { argv, cwd, exit } from "node:process"

import { format, resolveConfig } from "prettier"

// Runs `drizzle-kit generate` and converts each SQL migration it writes into a
// Kysely up/down TypeScript migration, so we keep Drizzle's automatic diffing
// while running migrations through the Kysely Migrator (src/database/migrate.ts).
//
// For every generated `<ts>_<name>/migration.sql` this:
//   - converts it in place to `migration.ts` (up + best-effort/stub down),
//     emitting each statement as its own `await sql`...`.execute(tx)`
//   - injects `updated_at` AFTER UPDATE triggers Drizzle can't track
//   - hoists `PRAGMA foreign_keys` out of the transaction (it is a no-op inside
//     one) around table rebuilds
//   - minifies the (committed but unread) `snapshot.json` to one line
//   - regenerates migrationRegistry.ts from the folders on disk
//
// Run via `yarn db:generate <name>` (a name is required). Running drizzle-kit
// directly skips all of the above, so always go through this script.

const MIGRATIONS_DIR = join(cwd(), "src", "database", "migrations")
const REGISTRY_PATH = join(cwd(), "src", "database", "migrationRegistry.ts")
const DRIZZLE_CONFIG = ".config/drizzle.config.ts"

const TEMP_TABLE = /^(__new_|_temp_)/
const FK_PRAGMA = /^PRAGMA\s+foreign_keys\s*=/i

const warnings: string[] = []
const stubbedDowns: string[] = []

type TableInfo = { updatedAt: boolean; pk: string[] }

function parseTable(statement: string, table: string): TableInfo {
  const updatedAt = /\bupdated_at\b/.test(statement)

  const composite = statement.match(/PRIMARY KEY\s*\(([^)]*)\)/i)
  if (composite) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const pk = composite[1]!
      .split(",")
      .map((col) => col.replace(/[`"\s]/g, ""))
      .filter(Boolean)
    return { updatedAt, pk }
  }

  // inline `<col> ... PRIMARY KEY` (not the composite `PRIMARY KEY(` form)
  const inline = statement.match(
    /[`"]?(\w+)[`"]?[^,\n]*?\bPRIMARY KEY\b(?!\s*\()/i,
  )
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  if (inline) return { updatedAt, pk: [inline[1]!] }

  warnings.push(
    `Table "${table}" has updated_at but no primary key; trigger uses rowid. Review.`,
  )
  return { updatedAt, pk: ["rowid"] }
}

function updateTrigger(table: string, pk: string[]): string {
  const where = pk.map((col) => `${col} = OLD.${col}`).join(" AND ")
  return (
    `CREATE TRIGGER \`${table}_update_trigger\` AFTER UPDATE ON \`${table}\` ` +
    `FOR EACH ROW BEGIN UPDATE \`${table}\` SET updated_at = CURRENT_TIMESTAMP ` +
    `WHERE ${where}; END`
  )
}

// Returns the statement that reverses `statement`, or null when it cannot be
// reversed automatically (any such statement makes the whole down() a stub).
function reverse(statement: string): string | null {
  let m
  if ((m = statement.match(/^CREATE TABLE\s+[`"]?(\w+)[`"]?/i)))
    return `DROP TABLE \`${m[1]}\``
  if ((m = statement.match(/^CREATE (?:UNIQUE )?INDEX\s+[`"]?(\w+)[`"]?/i)))
    return `DROP INDEX \`${m[1]}\``
  if ((m = statement.match(/^CREATE TRIGGER\s+[`"]?(\w+)[`"]?/i)))
    return `DROP TRIGGER \`${m[1]}\``
  if (
    (m = statement.match(
      /^ALTER TABLE\s+[`"]?(\w+)[`"]?\s+ADD\s+(?:COLUMN\s+)?[`"]?(\w+)[`"]?/i,
    ))
  )
    return `ALTER TABLE \`${m[1]}\` DROP COLUMN \`${m[2]}\``
  return null
}

type Parsed = { statements: string[]; needsForeignKeys: boolean }

function parseSql(sql: string, folder: string): Parsed {
  const raw = sql
    .split(/-->\s*statement-breakpoint/)
    .map((s) => s.trim().replace(/;\s*$/, "").trim())
    .filter((s) => s.length > 0 && !s.startsWith("--"))

  const out: string[] = []
  let needsForeignKeys = false
  // temp tables created during a SQLite table rebuild; their trigger is only
  // re-created once the temp table is renamed to the real table.
  const tempTables = new Map<string, TableInfo>()

  for (const statement of raw) {
    // Drizzle brackets rebuilds with `PRAGMA foreign_keys=OFF/ON`. That is a
    // no-op inside a transaction, so drop them here and hoist a single pair
    // around the transaction in the emitted up().
    if (FK_PRAGMA.test(statement)) {
      needsForeignKeys = true
      continue
    }

    out.push(statement)

    const created = statement.match(/^CREATE TABLE\s+[`"]?(\w+)[`"]?/i)
    if (created) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const table = created[1]!
      const info = parseTable(statement, table)
      if (TEMP_TABLE.test(table)) {
        tempTables.set(table, info)
      } else if (info.updatedAt) {
        out.push(updateTrigger(table, info.pk))
        warnings.push(`Added updated_at trigger for "${table}". Review.`)
      }
      continue
    }

    const renamed = statement.match(
      /^ALTER TABLE\s+[`"]?(\w+)[`"]?\s+RENAME TO\s+[`"]?(\w+)[`"]?/i,
    )
    if (renamed) {
      needsForeignKeys = true
      const [, from, to] = renamed
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const info = tempTables.get(from!)
      if (info?.updatedAt) {
        out.push(`DROP TRIGGER IF EXISTS \`${to}_update_trigger\``)
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        out.push(updateTrigger(to!, info.pk))
        warnings.push(
          `Re-created updated_at trigger for rebuilt table "${to}". Review.`,
        )
      }
    }
  }

  if (needsForeignKeys)
    warnings.push(
      `Migration "${folder}" contains a table rebuild; down() is a stub to fill in.`,
    )

  return { statements: out, needsForeignKeys }
}

// Drizzle quotes identifiers with backticks; swap to double quotes so the SQL
// can live inside a `sql`...`` template literal (string literals stay single
// quoted, so this only ever re-quotes identifiers).
function toTemplate(statement: string): string {
  return statement.replace(/`/g, '"')
}

function executeCalls(statements: string[], target: string): string {
  return statements
    .map((s) => `    await sql\`${toTemplate(s)}\`.execute(${target})`)
    .join("\n\n")
}

function upBody(statements: string[], needsForeignKeys: boolean): string {
  const txn = `  await db.transaction().execute(async (tx) => {
${executeCalls(statements, "tx")}
  })`
  const body = needsForeignKeys
    ? `  await sql\`PRAGMA foreign_keys = OFF\`.execute(db)
${txn}
  await sql\`PRAGMA foreign_keys = ON\`.execute(db)`
    : txn
  return `export async function up(db: Kysely<unknown>): Promise<void> {
${body}
}`
}

function downBody(folder: string, statements: string[] | null): string {
  if (statements === null)
    // not async: a stub with no await would trip require-await
    return `export function down(): Promise<void> {
  // TODO: no automatic down for "${folder}" -- it contains a SQLite table
  // rebuild or another statement that cannot be reversed automatically. Write
  // the reversal by hand.
  return Promise.reject(new Error(\`No down migration for "${folder}"\`))
}`
  if (statements.length === 0)
    return `export async function down(): Promise<void> {}`
  return `export async function down(db: Kysely<unknown>): Promise<void> {
  await db.transaction().execute(async (tx) => {
${executeCalls(statements, "tx")}
  })
}`
}

function migrationFile(folder: string, parsed: Parsed): string {
  const { statements, needsForeignKeys } = parsed
  const reversed = statements.map(reverse)
  const reversible = reversed.every((s) => s !== null)
  const downStatements = reversible ? [...reversed].reverse() : null
  if (!reversible) stubbedDowns.push(folder)

  return `import { type Kysely, sql } from "kysely"

// Generated from the Drizzle migration "${folder}" by \`yarn db:generate\`.
// Prefer editing src/database/drizzle/schema.ts and regenerating over editing
// this file by hand. But I can't stop you, I'm just a comment.

${upBody(statements, needsForeignKeys)}

${downBody(folder, downStatements)}
`
}

function baselineFile(folder: string): string {
  return `// No-op baseline generated by \`yarn db:generate\` for "${folder}". The legacy
// migrations (src/database/legacy) create the schema before the Kysely Migrator
// runs; this only seeds Drizzle's snapshot chain and the Kysely ledger.

export async function up(): Promise<void> {}

export async function down(): Promise<void> {}
`
}

function convert(folder: string) {
  const dir = join(MIGRATIONS_DIR, folder)
  const sqlPath = join(dir, "migration.sql")
  const snapshotPath = join(dir, "snapshot.json")

  const snapshot = JSON.parse(readFileSync(snapshotPath, "utf-8")) as {
    prevIds?: string[]
  }
  // The first migration (no predecessor) is the no-op baseline: legacy already
  // built the schema, so it only anchors Drizzle's snapshot chain.
  const baseline = (snapshot.prevIds?.length ?? 0) === 0

  const contents = baseline
    ? baselineFile(folder)
    : migrationFile(folder, parseSql(readFileSync(sqlPath, "utf-8"), folder))

  writeFileSync(join(dir, "migration.ts"), contents)
  rmSync(sqlPath)
  writeFileSync(snapshotPath, JSON.stringify(snapshot))

  console.info(`Converted ${folder}${baseline ? " (no-op baseline)" : ""}`)
}

function migrationFolders(): string[] {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => /^\d/.test(name))
    .sort()
}

function hasFile(folder: string, file: string): boolean {
  return readdirSync(join(MIGRATIONS_DIR, folder)).includes(file)
}

function identifier(folder: string): string {
  return `m_${folder.replace(/[^A-Za-z0-9_]/g, "_")}`
}

function writeRegistry() {
  const folders = migrationFolders().filter((f) => hasFile(f, "migration.ts"))
  const imports = folders
    .map(
      (f) =>
        `import * as ${identifier(f)} from "@/database/migrations/${f}/migration"`,
    )
    .join("\n")
  const entries = folders
    .map((f) => `  ${JSON.stringify(f)}: ${identifier(f)},`)
    .join("\n")

  writeFileSync(
    REGISTRY_PATH,
    `import { type Migration } from "kysely"

${imports}

// Generated by \`yarn db:generate\`. Do not edit by hand. Migrations are applied
// at startup by the Kysely Migrator (src/database/migrate.ts) and via kysely-ctl
// (.config/kysely.config.ts), both reading this registry.
export const migrations: Record<string, Migration> = {
${entries}
}
`,
  )
}

async function formatFile(path: string) {
  const options = await resolveConfig(path)
  const formatted = await format(readFileSync(path, "utf-8"), {
    ...options,
    filepath: path,
  })
  writeFileSync(path, formatted)
}

async function main() {
  const name = argv[2]
  if (!name) {
    console.error(
      "Usage: yarn db:generate <name>  (a migration name is required)",
    )
    exit(1)
  }

  execFileSync(
    "drizzle-kit",
    ["generate", "--config", DRIZZLE_CONFIG, "--name", name],
    { stdio: "inherit" },
  )

  const pending = migrationFolders().filter((f) => hasFile(f, "migration.sql"))
  for (const folder of pending) convert(folder)

  // Always regenerated from the folders on disk, so deleting a migration folder
  // self-heals the registry.
  writeRegistry()

  const generated = [
    ...pending.map((f) => join(MIGRATIONS_DIR, f, "migration.ts")),
    REGISTRY_PATH,
  ]
  for (const path of generated) await formatFile(path)

  if (pending.length === 0)
    console.info("No new Drizzle migrations to convert.")

  if (warnings.length > 0) {
    console.warn("\nReview:")
    for (const warning of warnings) console.warn(`  - ${warning}`)
  }
  if (stubbedDowns.length > 0) {
    console.warn(`\nWrite a down() by hand for: ${stubbedDowns.join(", ")}`)
  }
}

await main()

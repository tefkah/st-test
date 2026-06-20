import { Ajv } from "ajv"
import addFormats from "ajv-formats"

import { type OPDSAuthenticationDocument } from "../../types/auth.ts"
import { type OPDSFeed } from "../../types/feed.ts"
import { allSchemas } from "../registry.generated.ts"
import { roots } from "../roots.generated.ts"

/**
 * a single AJV instance with every vendored schema registered. the schema set
 * and the root $ids both come from `yarn schemas:sync`. nothing here is
 * hand-maintained. `compile.ts` reuses this instance to emit the standalone
 * (tree-shakeable) validators; importing this module gives you the live ones.
 */
export const ajv = new Ajv({
  allowUnionTypes: true,
  code: {
    esm: true,
    source: true,
    optimize: true,
  },
})

addFormats.default(ajv)
ajv.addSchema(allSchemas)

const getValidator = <T>(id: string) => {
  const fn = ajv.getSchema<T>(id)
  if (!fn) throw new Error(`schema not registered: ${id}`)
  return fn
}

/** live validator for an OPDS 2.0 feed. */
export const validateFeed = getValidator<OPDSFeed>(roots.feed)

/** live validator for an OPDS Authentication Document. */
export const validateAuth = getValidator<OPDSAuthenticationDocument>(
  roots.authentication,
)

/** @deprecated use {@link validateFeed}. kept for back-compat. */
export const validate = validateFeed

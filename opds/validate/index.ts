/**
 * opt-in schema validation. importing this pulls in the precompiled AJV
 * standalone validators (~400kb); the core model never imports it, so callers
 * that trust their input pay nothing.
 */
import { Feed } from "../model/Feed.ts"
import { AuthDocument } from "../model/auth/AuthDocument.ts"
import { type OPDSError, toOPDSError } from "../result.ts"
import {
  type StandaloneValidator,
  validateAuth as validateAuthFn,
  validateFeed as validateFeedFn,
} from "../schemas/ajv/standalone.cjs"

const run =
  (fn: StandaloneValidator) =>
  (json: unknown): OPDSError[] | null => {
    if (fn(json)) return null
    return (fn.errors ?? []).map(toOPDSError)
  }

/** validates an OPDS2 feed, returning located errors or null when valid. */
export const validateFeed = run(validateFeedFn)

/** validates an OPDS Authentication Document. */
export const validateAuth = run(validateAuthFn)

/** parses a feed with full schema validation. */
export const parseFeed = (json: unknown) =>
  Feed.deserialize(json, { validate: validateFeed })

/** parses an Authentication Document with full schema validation. */
export const parseAuthDocument = (json: unknown) =>
  AuthDocument.deserialize(json, { validate: validateAuth })

// the live AJV validators (which bundle ajv, frontend-friendly) are exposed
// separately at `@storyteller-platform/opds/validate/ajv`. keeping them out of
// this entry lets `./validate` ship the self-contained standalone validators.

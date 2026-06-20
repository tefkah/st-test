/**
 * OPDS Authentication Document.
 * https://drafts.opds.io/schema/authentication.schema.json
 *
 * hand-written to match the json-schema-to-typescript output style, since the
 * schema is small and references the shared link schema.
 */
import { type LinkObjectForTheReadiumWebPublicationManifest } from "./feed.ts"

export interface OPDSAuthenticationDocument {
  /** Title of the Catalog being accessed */
  title: string
  /** Canonical location for the Authentication Document */
  id: string
  /** A description of the service being displayed to the user */
  description?: string
  links?: LinkObjectForTheReadiumWebPublicationManifest[]
  /** A list of supported Authentication Flows */
  authentication: OPDSAuthenticationFlow[]
}

export interface OPDSAuthenticationFlow {
  /** URI identifying the authentication flow, e.g. http://opds-spec.org/auth/basic */
  type: string
  links?: LinkObjectForTheReadiumWebPublicationManifest[]
  labels?: {
    login?: string
    password?: string
  }
}

import { Links, Metadata } from "@readium/shared"

import { type Result, err, ok } from "../result.ts"
import { type OPDSPublication as OPDSPublicationJSON } from "../types/feed.ts"

/**
 * a publication entry in an OPDS feed: webpub metadata plus acquisition links
 * and optional cover images. reuses @readium/shared's `Metadata`/`Links`.
 */
export class OPDSPublication {
  readonly metadata: Metadata
  readonly links: Links
  readonly images?: Links

  constructor(values: { metadata: Metadata; links: Links; images?: Links }) {
    this.metadata = values.metadata
    this.links = values.links
    this.images = values.images
  }

  static deserialize(
    json: OPDSPublicationJSON,
    path: string,
  ): Result<OPDSPublication> {
    const metadata = Metadata.deserialize(json.metadata)
    if (!metadata) {
      return err([
        {
          path: `${path}/metadata`,
          message: "invalid publication metadata",
          keyword: "construct",
        },
      ])
    }

    const links = Links.deserialize(json.links)
    if (!links) {
      return err([
        { path: `${path}/links`, message: "invalid links", keyword: "construct" },
      ])
    }

    return ok(
      new OPDSPublication({
        metadata,
        links,
        images: json.images ? Links.deserialize(json.images) : undefined,
      }),
    )
  }

  serialize(): OPDSPublicationJSON {
    const json = {
      metadata: this.metadata.serialize() as OPDSPublicationJSON["metadata"],
      links: this.links.serialize() as OPDSPublicationJSON["links"],
    } as OPDSPublicationJSON
    if (this.images) {
      json.images = this.images.serialize() as OPDSPublicationJSON["images"]
    }
    return json
  }
}

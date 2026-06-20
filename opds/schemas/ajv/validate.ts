import { Ajv } from "ajv"
import addFormats from "ajv-formats"

import a11ySchema from "../webpub/a11y.schema.json" with { type: "json" }
import altIdentifierSchema from "../webpub/altIdentifier.schema.json" with { type: "json" }
import articleSchema from "../webpub/article.schema.json" with { type: "json" }
import chapterSchema from "../webpub/chapter.schema.json" with { type: "json" }
import collectionSchema from "../webpub/collection.schema.json" with { type: "json" }
import contributorSchema from "../webpub/contributor.schema.json" with { type: "json" }
import episodeSchema from "../webpub/episode.schema.json" with { type: "json" }
import encryptionPropertiesSchema from "../webpub/extensions/encryption/properties.schema.json" with { type: "json" }
import epubMetadataSchema from "../webpub/extensions/epub/metadata.schema.json" with { type: "json" }
import epubPropertiesSchema from "../webpub/extensions/epub/properties.schema.json" with { type: "json" }
import issueSchema from "../webpub/issue.schema.json" with { type: "json" }
import languageMapSchema from "../webpub/language-map.schema.json" with { type: "json" }
import linkSchema from "../webpub/link.schema.json" with { type: "json" }
import metadataSchema from "../webpub/metadata.schema.json" with { type: "json" }
import periodicalSchema from "../webpub/periodical.schema.json" with { type: "json" }
import seasonSchema from "../webpub/season.schema.json" with { type: "json" }
import seriesSchema from "../webpub/series.schema.json" with { type: "json" }
import storyArcSchema from "../webpub/storyArc.schema.json" with { type: "json" }
import subcollectionSchema from "../webpub/subcollection.schema.json" with { type: "json" }
import subjectSchema from "../webpub/subject.schema.json" with { type: "json" }
import volumeSchema from "../webpub/volume.schema.json" with { type: "json" }

import { type OPDSFeed } from "../../types/feed.ts"
import acquisitionObjectSchema from "../acquisition-object.schema.json" with { type: "json" }
import feedMetadataSchema from "../feed-metadata.schema.json" with { type: "json" }
import feedSchema from "../feed.schema.json" with { type: "json" }
import propertiesSchema from "../properties.schema.json" with { type: "json" }
import publicationSchema from "../publication.schema.json" with { type: "json" }

export const ajv = new Ajv({
  allowUnionTypes: true,

  code: {
    esm: true,
    source: true,
    optimize: true,
  },
})

addFormats.default(ajv)

export const validate = ajv
  .addSchema(acquisitionObjectSchema)
  .addSchema(feedMetadataSchema)
  .addSchema(publicationSchema)
  .addSchema(propertiesSchema)
  .addSchema(feedSchema)
  .addSchema(linkSchema)
  .addSchema(contributorSchema)
  .addSchema(seriesSchema)
  .addSchema(articleSchema)
  .addSchema(issueSchema)
  .addSchema(chapterSchema)
  .addSchema(altIdentifierSchema)
  .addSchema(episodeSchema)
  .addSchema(seasonSchema)
  .addSchema(storyArcSchema)
  .addSchema(a11ySchema)
  .addSchema(languageMapSchema)
  .addSchema(epubPropertiesSchema)
  .addSchema(encryptionPropertiesSchema)
  .addSchema(subcollectionSchema)
  .addSchema(collectionSchema)
  .addSchema(metadataSchema)
  .addSchema(epubMetadataSchema)
  .addSchema(periodicalSchema)
  .addSchema(subjectSchema)
  .addSchema(volumeSchema)
  .compile<OPDSFeed>(feedSchema)

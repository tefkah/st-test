import { Stack, TextInput, Textarea } from "@mantine/core"
import { DateInput } from "@mantine/dates"
import { type ReactNode } from "react"

import { type CreatorRelation, type SeriesRelation } from "@/database/books"
import { type Collection } from "@/database/collections"
import { type Creator } from "@/database/creators"
import { type Series } from "@/database/series"
import { type Status } from "@/database/statuses"
import { type Tag } from "@/database/tags"
import { type UUID } from "@/uuid"

import { AuthorsInput } from "./AuthorsInput"
import { CollectionsInput } from "./CollectionsInput"
import { CreatorsInput } from "./CreatorsInput"
import { type Alternative, MetadataFormField } from "./MetadataFormField"
import { NarratorsInput } from "./NarratorsInput"
import { SeriesInput } from "./SeriesInput"
import { StatusInput } from "./StatusInput"
import { TagsInput } from "./TagsInput"
import { type BookMetadataForm } from "./useBookMetadataForm"

export interface BookMetadataAlternatives {
  title?: Alternative<string>[]
  language?: Alternative<string | null>[]
  authors?: Alternative<string[]>[]
  creators?: Alternative<CreatorRelation[]>[]
  series?: Alternative<SeriesRelation[]>[]
  publicationDate?: Alternative<Date | null>[]
  description?: Alternative<string | null>[]
  narrators?: Alternative<string[]>[]
  tags?: Alternative<string[]>[]
  statusUuid?: Alternative<UUID>[]
  collections?: Alternative<UUID[]>[]
}

export interface BookMetadataFormFieldsProps {
  form: BookMetadataForm
  alternatives?: BookMetadataAlternatives
  referenceData: {
    creators: Creator[]
    series: Series[]
    tags: Tag[]
    statuses?: Status[]
    collections?: Collection[]
  }
  header?: ReactNode
  includeStatus?: boolean
  includeCollections?: boolean
}

export function BookMetadataFormFields({
  form,
  alternatives = {},
  referenceData,
  header,
  includeStatus = false,
  includeCollections = false,
}: BookMetadataFormFieldsProps) {
  const { creators, series, tags, statuses, collections } = referenceData
  const {
    creators: bookCreators,
    series: bookSeries,
    collections: bookCollections,
    statusUuid,
  } = form.values

  return (
    <Stack gap={16}>
      {header}

      {includeStatus && statuses && statusUuid !== undefined && (
        <StatusInput
          value={statusUuid}
          onChange={(value) => {
            form.setFieldValue("statusUuid", value)
          }}
          options={statuses}
        />
      )}

      <MetadataFormField
        alternatives={alternatives.title ?? []}
        onSelect={(value) => {
          form.setFieldValue("title", value)
        }}
      >
        <TextInput
          className="m-0"
          label="Title"
          {...form.getInputProps("title")}
        />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.tags ?? []}
        onSelect={(value) => {
          form.setFieldValue("tags", value)
        }}
      >
        <TagsInput tags={tags} {...form.getInputProps("tags")} />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.language ?? []}
        onSelect={(value) => {
          form.setFieldValue("language", value)
        }}
      >
        <TextInput
          className="m-0"
          label="Language"
          {...form.getInputProps("language")}
          value={form.values.language ?? ""}
        />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.publicationDate ?? []}
        onSelect={(value) => {
          form.setFieldValue("publicationDate", value)
        }}
      >
        <DateInput
          label="Publication date"
          valueFormat="YYYY-MM-DD"
          {...form.getInputProps("publicationDate")}
        />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.narrators ?? []}
        onSelect={(value) => {
          form.setFieldValue("narrators", value)
        }}
      >
        <NarratorsInput
          narrators={creators}
          {...form.getInputProps("narrators")}
        />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.description ?? []}
        onSelect={(value) => {
          form.setFieldValue("description", value)
        }}
      >
        <Textarea
          className="m-0"
          label="Description"
          {...form.getInputProps("description")}
          value={form.values.description ?? ""}
        />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.authors ?? []}
        onSelect={(value) => {
          form.setFieldValue("authors", value)
        }}
      >
        <AuthorsInput authors={creators} {...form.getInputProps("authors")} />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.creators ?? []}
        onSelect={(value) => {
          form.setFieldValue("creators", value)
        }}
      >
        <CreatorsInput
          values={bookCreators}
          getInputProps={form.getInputProps}
          removeCreator={(i) => {
            form.removeListItem("creators", i)
          }}
          addCreator={(creator) => {
            form.insertListItem("creators", creator)
          }}
          creators={creators}
        />
      </MetadataFormField>

      <MetadataFormField
        alternatives={alternatives.series ?? []}
        onSelect={(value) => {
          form.setFieldValue("series", value)
        }}
      >
        <SeriesInput
          values={bookSeries}
          getInputProps={form.getInputProps}
          removeSeries={(i) => {
            form.removeListItem("series", i)
          }}
          addSeries={(s) => {
            form.insertListItem("series", s)
          }}
          series={series}
        />
      </MetadataFormField>

      {includeCollections && collections && bookCollections !== undefined && (
        <MetadataFormField
          alternatives={alternatives.collections ?? []}
          onSelect={(value) => {
            form.setFieldValue("collections", value)
          }}
        >
          <CollectionsInput
            values={bookCollections}
            collections={collections}
            getInputProps={form.getInputProps}
          />
        </MetadataFormField>
      )}
    </Stack>
  )
}

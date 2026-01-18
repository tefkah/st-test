"use client"

import { Button, Group, Modal, Stack, Text } from "@mantine/core"
import { useEffect, useMemo } from "react"

import { BookThumbnailImage } from "@/components/books/BookThumbnailImage"
import {
  type BookMetadataAlternatives,
  BookMetadataFormFields,
} from "@/components/books/edit/BookMetadataFormFields"
import {
  createInitialFormValues,
  useBookMetadataForm,
} from "@/components/books/edit/useBookMetadataForm"
import {
  type BookRelationsUpdate,
  type BookUpdate,
  type BookWithRelations,
  type CreatorRelation,
  type SeriesRelation,
} from "@/database/books"
import {
  useListCreatorsQuery,
  useListSeriesQuery,
  useListTagsQuery,
  useUpdateBookMutation,
} from "@/store/api"

interface ExtractedMetadata {
  update: BookUpdate | null
  relations: BookRelationsUpdate
}

interface Props {
  isOpen: boolean
  onClose: () => void
  book: BookWithRelations
  extractedMetadata: ExtractedMetadata
  fileType: "ebook" | "audiobook" | "readaloud"
}

function buildAlternativesFromExtracted(
  extractedMetadata: ExtractedMetadata,
): BookMetadataAlternatives {
  const { update, relations } = extractedMetadata

  const extractedAuthors =
    relations.creators?.filter((c) => c.role === "aut") ?? []
  const extractedNarrators =
    relations.creators?.filter((c) => c.role === "nrt") ?? []
  const extractedOtherCreators =
    relations.creators?.filter((c) => c.role !== "aut" && c.role !== "nrt") ??
    []

  const alternatives: BookMetadataAlternatives = {}

  if (update?.title) {
    alternatives.title = [
      { key: "extracted", label: update.title, value: update.title },
    ]
  }

  if (relations.tags?.length) {
    alternatives.tags = [
      {
        key: "extracted",
        label: relations.tags.join(", "),
        value: relations.tags,
      },
    ]
  }

  if (update?.language) {
    alternatives.language = [
      { key: "extracted", label: update.language, value: update.language },
    ]
  }

  if (update?.publicationDate) {
    alternatives.publicationDate = [
      {
        key: "extracted",
        label: update.publicationDate,
        value: new Date(update.publicationDate),
      },
    ]
  }

  if (extractedNarrators.length) {
    alternatives.narrators = [
      {
        key: "extracted",
        label: extractedNarrators.map((n) => n.name).join(", "),
        value: extractedNarrators.map((n) => n.name),
      },
    ]
  }

  if (update?.description) {
    alternatives.description = [
      {
        key: "extracted",
        label: update.description,
        value: update.description,
      },
    ]
  }

  if (extractedAuthors.length) {
    alternatives.authors = [
      {
        key: "extracted",
        label: extractedAuthors.map((a) => a.name).join(", "),
        value: extractedAuthors.map((a) => a.name),
      },
    ]
  }

  if (extractedOtherCreators.length) {
    alternatives.creators = [
      {
        key: "extracted",
        label: extractedOtherCreators.map((c) => c.name).join(", "),
        value: extractedOtherCreators,
      },
    ]
  }

  if (relations.series?.length) {
    alternatives.series = [
      {
        key: "extracted",
        label: relations.series.map((s) => s.name).join(", "),
        value: relations.series,
      },
    ]
  }

  return alternatives
}

export function MetadataMergeModal({
  isOpen,
  onClose,
  book,
  extractedMetadata,
  fileType,
}: Props) {
  const [updateBook, { isLoading }] = useUpdateBookMutation()

  const { data: tags = [] } = useListTagsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const { data: series = [] } = useListSeriesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const { data: creators = [] } = useListCreatorsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })

  const form = useBookMetadataForm({
    initialValues: createInitialFormValues({
      title: book.title || "",
      language: book.language,
      authors: book.authors.map((a) => a.name),
      creators: book.creators as CreatorRelation[],
      series: book.series as SeriesRelation[],
      publicationDate: book.publicationDate,
      rating: book.rating,
      description: book.description,
      narrators: book.narrators.map((n) => n.name),
      tags: book.tags.map((t) => t.name),
    }),
  })

  const { setValues } = form

  useEffect(() => {
    setValues(
      createInitialFormValues({
        title: book.title || "",
        language: book.language,
        authors: book.authors.map((a) => a.name),
        creators: book.creators as CreatorRelation[],
        series: book.series as SeriesRelation[],
        publicationDate: book.publicationDate,
        rating: book.rating,
        description: book.description,
        narrators: book.narrators.map((n) => n.name),
        tags: book.tags.map((t) => t.name),
      }),
    )
  }, [book, setValues])

  const fileTypeLabel =
    fileType === "ebook"
      ? "e-book"
      : fileType === "audiobook"
        ? "audiobook"
        : "readaloud"

  async function handleSubmit() {
    const {
      authors,
      creators: formCreators,
      narrators,
      series: formSeries,
      tags: formTags,
      publicationDate,
      // these fields aren't used when simply merging metadata
      statusUuid: _statusUuid,
      collections: _collections,
      ...update
    } = form.values

    await updateBook({
      update: {
        uuid: book.uuid,
        ...update,
        publicationDate: publicationDate?.toISOString(),
        authors,
        creators: formCreators,
        narrators,
        series: formSeries,
        tags: formTags,
      },
    })
    onClose()
  }

  const alternatives = useMemo(
    () => buildAlternativesFromExtracted(extractedMetadata),
    [extractedMetadata],
  )

  return (
    <Modal
      opened={isOpen}
      onClose={onClose}
      title={`Merge metadata from ${fileTypeLabel}`}
      centered
      size="lg"
    >
      <Stack gap={32}>
        <Group className="justify-center">
          <BookThumbnailImage book={book} height="10rem" width="6.53125rem" />
        </Group>
        <Text>
          Select which metadata you&apos;d like to keep. Click the buttons below
          each field to use the value from the uploaded file.
        </Text>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleSubmit()
          }}
        >
          <BookMetadataFormFields
            form={form}
            alternatives={alternatives}
            referenceData={{ creators, series, tags }}
          />
          <Group className="mt-4 justify-end" gap={8}>
            <Button variant="outline" onClick={onClose}>
              Skip
            </Button>
            <Button type="submit" loading={isLoading}>
              Save
            </Button>
          </Group>
        </form>
      </Stack>
    </Modal>
  )
}

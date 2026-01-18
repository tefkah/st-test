"use client"

import {
  Button,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core"
import { DateInput } from "@mantine/dates"
import { useForm } from "@mantine/form"
import { useEffect, useMemo } from "react"

import { BookThumbnailImage } from "@/components/books/BookThumbnailImage"
import { AuthorsInput } from "@/components/books/edit/AuthorsInput"
import { CreatorsInput } from "@/components/books/edit/CreatorsInput"
import { NarratorsInput } from "@/components/books/edit/NarratorsInput"
import { SeriesInput } from "@/components/books/edit/SeriesInput"
import { TagsInput } from "@/components/books/edit/TagsInput"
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

  const extractedAuthors = useMemo(
    () =>
      extractedMetadata.relations.creators?.filter((c) => c.role === "aut") ??
      [],
    [extractedMetadata.relations.creators],
  )
  const extractedNarrators = useMemo(
    () =>
      extractedMetadata.relations.creators?.filter((c) => c.role === "nrt") ??
      [],
    [extractedMetadata.relations.creators],
  )
  const extractedOtherCreators = useMemo(
    () =>
      extractedMetadata.relations.creators?.filter(
        (c) => c.role !== "aut" && c.role !== "nrt",
      ) ?? [],
    [extractedMetadata.relations.creators],
  )

  const form = useForm({
    initialValues: {
      title: book.title || "",
      language: book.language ?? null,
      authors: book.authors.map((a) => a.name),
      creators: book.creators as CreatorRelation[],
      series: book.series as SeriesRelation[],
      publicationDate: book.publicationDate
        ? new Date(book.publicationDate)
        : null,
      rating: book.rating ?? null,
      description: book.description ?? null,
      narrators: book.narrators.map((n) => n.name),
      tags: book.tags.map((t) => t.name),
    },
  })

  useEffect(() => {
    form.setValues({
      title: book.title || "",
      language: book.language ?? null,
      authors: book.authors.map((a) => a.name),
      creators: book.creators as CreatorRelation[],
      series: book.series as SeriesRelation[],
      publicationDate: book.publicationDate
        ? new Date(book.publicationDate)
        : null,
      rating: book.rating ?? null,
      description: book.description ?? null,
      narrators: book.narrators.map((n) => n.name),
      tags: book.tags.map((t) => t.name),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book])

  const {
    creators: bookCreators,
    series: bookSeries,
  } = form.values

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

  function hasExtractedValue(field: keyof BookUpdate): boolean {
    return (
      extractedMetadata.update !== null &&
      extractedMetadata.update[field] !== undefined &&
      extractedMetadata.update[field] !== null
    )
  }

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
          <BookThumbnailImage
            book={book}
            height="10rem"
            width="6.53125rem"
          />
        </Group>
        <Text>
          Select which metadata you'd like to keep. Click the buttons below each
          field to use the value from the uploaded file.
        </Text>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleSubmit()
          }}
        >
          <Stack gap={16}>
            <Stack gap={4}>
              <TextInput
                className="m-0"
                label="Title"
                {...form.getInputProps("title")}
              />
              {hasExtractedValue("title") && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "title",
                      extractedMetadata.update?.title ?? "",
                    )
                  }}
                >
                  {extractedMetadata.update?.title}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
              <TagsInput tags={tags} {...form.getInputProps("tags")} />
              {extractedMetadata.relations.tags?.length ? (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "tags",
                      extractedMetadata.relations.tags ?? [],
                    )
                  }}
                >
                  {extractedMetadata.relations.tags.join(", ")}
                </Button>
              ) : null}
            </Stack>

            <Stack gap={4}>
              <TextInput
                className="m-0"
                label="Language"
                {...form.getInputProps("language")}
                value={form.values.language ?? ""}
              />
              {hasExtractedValue("language") && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "language",
                      extractedMetadata.update?.language ?? null,
                    )
                  }}
                >
                  {extractedMetadata.update?.language}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
              <DateInput
                label="Publication date"
                valueFormat="YYYY-MM-DD"
                {...form.getInputProps("publicationDate")}
              />
              {hasExtractedValue("publicationDate") && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "publicationDate",
                      extractedMetadata.update?.publicationDate
                        ? new Date(extractedMetadata.update.publicationDate)
                        : null,
                    )
                  }}
                >
                  {extractedMetadata.update?.publicationDate}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
              <NarratorsInput
                narrators={creators}
                {...form.getInputProps("narrators")}
              />
              {extractedNarrators.length > 0 && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "narrators",
                      extractedNarrators.map((n) => n.name),
                    )
                  }}
                >
                  {extractedNarrators.map((n) => n.name).join(", ")}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
              <Textarea
                className="m-0"
                label="Description"
                {...form.getInputProps("description")}
                value={form.values.description ?? ""}
              />
              {hasExtractedValue("description") && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "description",
                      extractedMetadata.update?.description ?? null,
                    )
                  }}
                >
                  {extractedMetadata.update?.description}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
              <AuthorsInput
                authors={creators}
                {...form.getInputProps("authors")}
              />
              {extractedAuthors.length > 0 && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "authors",
                      extractedAuthors.map((a) => a.name),
                    )
                  }}
                >
                  {extractedAuthors.map((a) => a.name).join(", ")}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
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
              {extractedOtherCreators.length > 0 && (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue("creators", extractedOtherCreators)
                  }}
                >
                  {extractedOtherCreators.map((c) => c.name).join(", ")}
                </Button>
              )}
            </Stack>

            <Stack gap={4}>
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
              {extractedMetadata.relations.series?.length ? (
                <Button
                  variant="outline"
                  className="border-gray-200 bg-gray-100 font-normal text-gray-800"
                  classNames={{ inner: "justify-start" }}
                  onClick={() => {
                    form.setFieldValue(
                      "series",
                      extractedMetadata.relations.series ?? [],
                    )
                  }}
                >
                  {extractedMetadata.relations.series
                    .map((s) => s.name)
                    .join(", ")}
                </Button>
              ) : null}
            </Stack>

            <Group className="justify-end" gap={8}>
              <Button variant="outline" onClick={onClose}>
                Skip
              </Button>
              <Button type="submit" loading={isLoading}>
                Save
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Modal>
  )
}

import { Button, Group, MenuItem, Modal, Stack, Text } from "@mantine/core"
import { useDisclosure } from "@mantine/hooks"
import { IconArrowMerge } from "@tabler/icons-react"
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
  type BookWithRelations,
  type CreatorRelation,
  type SeriesRelation,
} from "@/database/books"
import {
  useGetCurrentUserQuery,
  useListBooksQuery,
  useListCollectionsQuery,
  useListCreatorsQuery,
  useListSeriesQuery,
  useListStatusesQuery,
  useListTagsQuery,
  useMergeBooksMutation,
} from "@/store/api"
import { type UUID } from "@/uuid"

const EMPTY_BOOKS: BookWithRelations[] = []

interface Props {
  selected: Set<UUID>
  onCommit: () => void
}

function buildAlternatives(
  books: BookWithRelations[],
): BookMetadataAlternatives {
  return {
    title: books
      .filter((b) => b.title)
      .map((b) => ({ key: b.uuid, label: b.title, value: b.title })),
    tags: books
      .filter((b) => b.tags.length)
      .map((b) => ({
        key: b.uuid,
        label: b.tags.map((t) => t.name).join(", "),
        value: b.tags.map((t) => t.name),
      })),
    language: books
      .filter(
        (b): b is BookWithRelations & { language: string } => !!b.language,
      )
      .map((b) => ({
        key: b.uuid,
        label: b.language,
        value: b.language,
      })),
    publicationDate: books
      .filter(
        (b): b is BookWithRelations & { publicationDate: string } =>
          !!b.publicationDate,
      )
      .map((b) => ({
        key: b.uuid,
        label: b.publicationDate,
        value: new Date(b.publicationDate),
      })),
    narrators: books
      .filter((b) => b.narrators.length)
      .map((b) => ({
        key: b.uuid,
        label: b.narrators.map((n) => n.name).join(", "),
        value: b.narrators.map((n) => n.name),
      })),
    description: books
      .filter(
        (b): b is BookWithRelations & { description: string } =>
          !!b.description,
      )
      .map((b) => ({
        key: b.uuid,
        label: b.description,
        value: b.description,
      })),
    authors: books
      .filter((b) => b.authors.length)
      .map((b) => ({
        key: b.uuid,
        label: b.authors.map((a) => a.name).join(", "),
        value: b.authors.map((a) => a.name),
      })),
    creators: books
      .filter((b) => b.creators.length)
      .map((b) => ({
        key: b.uuid,
        label: b.creators.map((c) => c.name).join(", "),
        value: b.creators as CreatorRelation[],
      })),
    series: books
      .filter((b) => b.series.length)
      .map((b) => ({
        key: b.uuid,
        label: b.series.map((s) => s.name).join(", "),
        value: b.series as SeriesRelation[],
      })),
    collections: books
      .filter((b) => b.collections.length)
      .map((b) => ({
        key: b.uuid,
        label: b.collections.map((c) => c.name).join(", "),
        value: b.collections.map((c) => c.uuid),
      })),
  }
}

export function MergeBooksItem({ selected, onCommit }: Props) {
  const [isOpen, { open, close }] = useDisclosure()

  const { data: currentUser } = useGetCurrentUserQuery()
  const [mergeBooks] = useMergeBooksMutation()

  const { data: allBooks = EMPTY_BOOKS } = useListBooksQuery()

  const books = useMemo(
    () => allBooks.filter((book) => selected.has(book.uuid)),
    [allBooks, selected],
  )

  const { data: collections = [] } = useListCollectionsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const { data: tags = [] } = useListTagsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const { data: statuses = [] } = useListStatusesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const { data: series = [] } = useListSeriesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const { data: creators = [] } = useListCreatorsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })

  const disabled = useMemo(() => {
    if (selected.size > 3) return true

    const counts = { readaloud: 0, ebook: 0, audiobook: 0 }

    for (const book of books) {
      if (book.ebook) counts.ebook++
      if (book.audiobook) counts.audiobook++
      if (book.readaloud) counts.readaloud++
    }

    return counts.readaloud > 1 || counts.ebook > 1 || counts.audiobook > 1
  }, [books, selected.size])

  const readaloud = books.find((book) => book.readaloud)
  const ebook = books.find((book) => book.ebook)
  const audiobook = books.find((book) => book.audiobook)

  const initialCollections = useMemo(
    () =>
      Array.from(
        new Set(
          books
            .flatMap((book) => book.collections)
            .map((collection) => collection.uuid),
        ),
      ),
    [books],
  )

  const initialTags = useMemo(
    () =>
      Array.from(
        new Set(books.flatMap((book) => book.tags).map((tag) => tag.name)),
      ),
    [books],
  )

  const initialPublicationDate =
    readaloud?.publicationDate ||
    ebook?.publicationDate ||
    audiobook?.publicationDate

  const form = useBookMetadataForm({
    initialValues: createInitialFormValues({
      title: readaloud?.title || ebook?.title || audiobook?.title || "",
      language: readaloud?.language || ebook?.language || audiobook?.language,
      authors: (
        readaloud?.authors ??
        ebook?.authors ??
        audiobook?.authors ??
        ([] as CreatorRelation[])
      ).map((a) => a.name),
      creators:
        readaloud?.creators ??
        ebook?.creators ??
        audiobook?.creators ??
        ([] as CreatorRelation[]),
      series:
        readaloud?.series ??
        ebook?.series ??
        audiobook?.series ??
        ([] as SeriesRelation[]),
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      statusUuid: (readaloud?.status?.uuid ??
        ebook?.status?.uuid ??
        audiobook?.status?.uuid)!,
      collections: initialCollections,
      publicationDate: initialPublicationDate,
      rating: readaloud?.rating || ebook?.rating || audiobook?.rating,
      description:
        readaloud?.description || ebook?.description || audiobook?.description,
      narrators: (
        audiobook?.narrators ??
        readaloud?.narrators ??
        ebook?.narrators ??
        ([] as CreatorRelation[])
      ).map((n) => n.name),
      tags: initialTags,
    }),
  })

  // v to make the eslint-disable-line comment stay in the correct place
  // prettier-ignore
  useEffect(() => {
    form.setValues(
      createInitialFormValues({
        title: readaloud?.title || ebook?.title || audiobook?.title || "",
        language: readaloud?.language || ebook?.language || audiobook?.language,
        authors: (
          readaloud?.authors ??
          ebook?.authors ??
          audiobook?.authors ??
          ([] as CreatorRelation[])
        ).map((a) => a.name),
        creators:
          readaloud?.creators ??
          ebook?.creators ??
          audiobook?.creators ??
          ([] as CreatorRelation[]),
        series:
          readaloud?.series ??
          ebook?.series ??
          audiobook?.series ??
          ([] as SeriesRelation[]),
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        statusUuid: (readaloud?.status?.uuid ??
          ebook?.status?.uuid ??
          audiobook?.status?.uuid)!,
        collections: initialCollections,
        publicationDate: initialPublicationDate,
        rating: readaloud?.rating || ebook?.rating || audiobook?.rating,
        description:
          readaloud?.description || ebook?.description || audiobook?.description,
        narrators: (
          audiobook?.narrators ??
          readaloud?.narrators ??
          ebook?.narrators ??
          ([] as CreatorRelation[])
        ).map((n) => n.name),
        tags: initialTags,
      }),
    )
  }, [ // eslint-disable-line react-hooks/exhaustive-deps
    // Form isn't a stable reference, but form.setValues is, I guess?
    audiobook?.authors,
    audiobook?.creators,
    audiobook?.description,
    audiobook?.language,
    audiobook?.narrators,
    audiobook?.rating,
    audiobook?.series,
    audiobook?.status?.uuid,
    audiobook?.title,
    ebook?.authors,
    ebook?.creators,
    ebook?.description,
    ebook?.language,
    ebook?.narrators,
    ebook?.rating,
    ebook?.series,
    ebook?.status?.uuid,
    ebook?.title,
    initialCollections,
    initialPublicationDate,
    initialTags,
    readaloud?.authors,
    readaloud?.creators,
    readaloud?.description,
    readaloud?.language,
    readaloud?.narrators,
    readaloud?.rating,
    readaloud?.series,
    readaloud?.status?.uuid,
    readaloud?.title,
  ])

  const alternatives = useMemo(() => buildAlternatives(books), [books])

  return (
    <>
      <Modal opened={isOpen} onClose={close} title="Merge books" centered>
        <Stack gap={32}>
          <Group className="justify-center">
            {books.map((book) => (
              <BookThumbnailImage
                key={book.uuid}
                book={book}
                height="10rem"
                width="6.53125rem"
              />
            ))}
          </Group>
          <Text>
            Select which metadata you&apos;d like to keep from each book.
          </Text>
          <form
            onSubmit={form.onSubmit(async (values) => {
              onCommit()

              const {
                authors,
                creators: formCreators,
                narrators,
                series: formSeries,
                collections: formCollections,
                tags: formTags,
                publicationDate,
                statusUuid,
                ...update
              } = values

              await mergeBooks({
                update: {
                  ...update,
                  publicationDate:
                    publicationDate && new Date(publicationDate).toISOString(),
                },
                relations: {
                  creators: [
                    ...formCreators,
                    ...authors.map((name) => ({
                      name,
                      fileAs: name,
                      role: "aut" as const,
                    })),
                    ...narrators.map((name) => ({
                      name,
                      fileAs: name,
                      role: "nrt" as const,
                    })),
                  ],
                  ...(currentUser &&
                    statusUuid && {
                      status: { statusUuid, userId: currentUser.id },
                    }),
                  series: formSeries,
                  ...(formCollections && { collections: formCollections }),
                  tags: formTags,
                },
                from: Array.from(selected),
              })
            })}
          >
            <BookMetadataFormFields
              form={form}
              alternatives={alternatives}
              referenceData={{
                creators,
                series,
                tags,
                statuses,
                collections,
              }}
              includeStatus
              includeCollections
            />
            <Button type="submit" className="mt-4 self-end">
              Merge
            </Button>
          </form>
        </Stack>
      </Modal>
      <MenuItem
        leftSection={<IconArrowMerge size={14} />}
        onClick={open}
        disabled={disabled}
      >
        Merge books
      </MenuItem>
    </>
  )
}

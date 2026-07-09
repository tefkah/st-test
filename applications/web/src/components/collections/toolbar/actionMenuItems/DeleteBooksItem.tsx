import {
  Button,
  Checkbox,
  Code,
  Group,
  List,
  MenuItem,
  Modal,
  ScrollArea,
  Stack,
  Text,
} from "@mantine/core"
import { useForm } from "@mantine/form"
import { useDisclosure } from "@mantine/hooks"
import { IconBooksOff } from "@tabler/icons-react"
import { useEffect, useMemo, useState } from "react"

import { getPathsThatWontBeDeleted } from "@/actions/getReferencePathsAction"
import { type BookWithRelations } from "@/database/books"
// import { usePermissions } from "@/hooks/usePermissions"
import { useDeleteBooksMutation, useListBooksQuery } from "@/store/api"
import { type UUID } from "@/uuid"

import { TitleSummary } from "./TitleSummary"

const EMPTY_BOOKS: BookWithRelations[] = []

interface Props {
  selected: Set<UUID>
  onCommit: () => void
}

export function DeleteBooksItem({ selected, onCommit }: Props) {
  const { books } = useListBooksQuery(undefined, {
    selectFromResult: (result) => ({
      books:
        result.data?.filter((book) => selected.has(book.uuid)) ?? EMPTY_BOOKS,
    }),
  })

  const [isOpen, { open, close }] = useDisclosure()

  // const permissions = usePermissions()

  const [deleteBooks] = useDeleteBooksMutation()

  const form = useForm({
    initialValues: {
      preventReImport: false,
    },
  })

  const allCandidatePaths = useMemo(
    () =>
      books.flatMap((book) =>
        [
          book.ebook?.filepath,
          book.audiobook?.filepath,
          book.readaloud?.filepath,
        ].filter((p): p is string => !!p),
      ),
    [books],
  )

  const [undeleted, setUndeletedGroups] = useState<{
    [key: UUID]: {
      title: string
      paths: { filepath: string; reason: string }[]
    }
  } | null>(null)

  useEffect(() => {
    if (!isOpen || allCandidatePaths.length === 0) {
      setUndeletedGroups(null)
      return
    }
    let cancelled = false
    void getPathsThatWontBeDeleted(Array.from(selected)).then((result) => {
      if (!cancelled)
        setUndeletedGroups(
          result.reduce<{
            [key: UUID]: {
              title: string
              paths: { filepath: string; reason: string }[]
            }
          }>((acc, r) => {
            const paths = r.paths
              .filter((p) => !p.removed)
              .map((p) => ({ filepath: p.filepath, reason: p.reason ?? "" }))
            if (paths.length === 0) {
              return acc
            }

            acc[r.book.uuid] = {
              title: r.book.title,
              paths,
            }
            return acc
          }, {}),
        )
    })
    return () => {
      cancelled = true
    }
  }, [isOpen, allCandidatePaths.length, selected])

  const totalUndeletedBooks = Object.keys(undeleted ?? {}).reduce(
    (sum, group) => sum + group.length,
    0,
  )
  const totalUndeletedFiles = Object.values(undeleted ?? {}).reduce(
    (sum, group) => sum + group.paths.length,
    0,
  )
  return (
    <>
      <Modal
        opened={isOpen}
        onClose={close}
        title="Deleting books"
        centered
        size="sm"
      >
        <Stack>
          <Text>
            Are you sure you want to delete <TitleSummary books={books} />?
          </Text>
          <Text size="sm" c="dimmed">
            Library-owned files will be deleted. Files in your watch folders
            (reference imports) are left on disk.
          </Text>
          {totalUndeletedBooks > 0 && (
            <Stack gap="xs">
              <Text size="sm" fw={500}>
                {totalUndeletedFiles} file{totalUndeletedFiles === 1 ? "" : "s"}{" "}
                across {totalUndeletedBooks} book
                {totalUndeletedBooks === 1 ? "" : "s"} will remain on disk:
              </Text>
              <ScrollArea.Autosize mah={200}>
                <Stack gap="xs">
                  {Object.entries(undeleted ?? {}).map(([uuid, book]) => (
                    <Stack key={uuid} gap={2}>
                      <Text size="sm" fw={500}>
                        {book.title}
                      </Text>
                      <List size="sm" spacing={2}>
                        {book.paths.map((path) => (
                          <List.Item key={`${uuid}-${path.filepath}`}>
                            <Code>{path.filepath}</Code>
                            <Text size="xs" c="dimmed">
                              {path.reason}
                            </Text>
                          </List.Item>
                        ))}
                      </List>
                    </Stack>
                  ))}
                </Stack>
              </ScrollArea.Autosize>
            </Stack>
          )}
          <form
            className="flex flex-col gap-4"
            onSubmit={form.onSubmit(async ({ preventReImport }) => {
              onCommit()

              await deleteBooks({
                books: Array.from(selected),
                preventReImport,
              })
            })}
          >
            <Checkbox
              label="Prevent these books from being re-imported"
              {...form.getInputProps("preventReImport", { type: "checkbox" })}
            />

            <Group justify="space-between">
              <Button variant="subtle" onClick={close}>
                Cancel
              </Button>
              <Button type="submit">Delete</Button>
            </Group>
          </form>
        </Stack>
      </Modal>
      <MenuItem
        leftSection={<IconBooksOff size={14} className="text-red-600" />}
        onClick={() => {
          open()
        }}
      >
        Delete books
      </MenuItem>
    </>
  )
}

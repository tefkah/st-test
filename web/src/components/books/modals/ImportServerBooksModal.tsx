import {
  ActionIcon,
  Button,
  Combobox,
  Group,
  Loader,
  Modal,
  Pill,
  Text,
  TextInput,
  Tooltip,
  useCombobox,
} from "@mantine/core"
import {
  IconCheck,
  IconChevronUp,
  IconDatabase,
  IconFile,
  IconFolder,
  IconFolderOpen,
  IconHome,
  IconX,
} from "@tabler/icons-react"
import cx from "classnames"
import { matchSorter } from "match-sorter"
import { useEffect, useRef, useState, useTransition } from "react"

import { getSuggestedImportPathAction } from "@/actions/getSuggestedImportPathAction"
import {
  type DirectoryEntry,
  type DirectoryFileEntry,
  listDirectoryAction,
} from "@/actions/listDirectoryAction"
import { cn } from "@/cn"
import { formatBytes } from "@/strings"

function dirname(path: string) {
  const segments = path.split("/")
  const dirSegments = segments.slice(0, -1)
  return [...dirSegments, ""].join("/")
}

function basename(path: string) {
  const segments = path.split("/")
  return segments[segments.length - 1] ?? ""
}

function parentDir(path: string) {
  const normalized = path.replace(/\/+$/, "")
  const parent = dirname(normalized)
  return parent || "/"
}

function useImportPaths() {
  const [paths, setPaths] = useState<{
    suggestedPath: string
    dataDir: string
  } | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    void getSuggestedImportPathAction().then((result) => {
      setPaths({
        suggestedPath: result.suggestedPath,
        dataDir: result.dataDir,
      })
      setIsLoading(false)
    })
  }, [])

  return { paths, isLoading }
}

function useListDirectoryAction(
  currentSearchDirectory: string | null,
  types: ("ebook" | "audiobook")[],
  setCurrentSearchDirectory: (directory: string | null) => void,
  suggestedPath: string | null,
) {
  const [entries, setEntries] = useState<DirectoryEntry[]>([])

  const [actionIsPending, setActionIsPending] = useState(false)

  useEffect(() => {
    const startPath = currentSearchDirectory ?? suggestedPath
    if (startPath === null) return

    setActionIsPending(true)
    void listDirectoryAction(dirname(startPath), types).then(
      ({ entries, directory }) => {
        if (!currentSearchDirectory) {
          setCurrentSearchDirectory(directory)
        }
        setEntries(entries)
        setActionIsPending(false)
      },
    )
  }, [currentSearchDirectory, types, setCurrentSearchDirectory, suggestedPath])

  const matchedEntries = matchSorter(
    entries,
    currentSearchDirectory ? basename(currentSearchDirectory) : "",
    {
      keys: ["name"],
    },
  )

  return { entries: matchedEntries, actionIsPending }
}

interface Props {
  isOpen: boolean
  importAction: (
    values: DirectoryFileEntry[],
    // there's probably a more elegant way to do this
    // eslint-disable-next-line @typescript-eslint/no-invalid-void-type
  ) => Promise<void | { error: string }>
  onClose: () => void
  /**
   * put a limit to the number of files that can be imported
   * @default undefined means no limit
   */
  maxFiles?: number | null
  types?: ("ebook" | "audiobook")[]
}

export function ImportServerBooksModal({
  isOpen,
  importAction,
  onClose,
  maxFiles,
  types = ["ebook", "audiobook"],
}: Props) {
  const combobox = useCombobox()
  const inputRef = useRef<HTMLInputElement>(null)

  const { updateSelectedOptionIndex, selectFirstOption, focusTarget } = combobox

  const [currentSearchDirectory, setCurrentSearchDirectory] = useState<
    string | null
  >(null)
  const [values, setValues] = useState<DirectoryFileEntry[]>([])

  const { paths, isLoading: pathsLoading } = useImportPaths()

  const { entries, actionIsPending } = useListDirectoryAction(
    currentSearchDirectory,
    types,
    setCurrentSearchDirectory,
    paths?.suggestedPath ?? null,
  )

  const handleSelectAll = () => {
    setImportError(null)
    if (maxFiles && values.length >= maxFiles) {
      setImportError(`You cannot select more than ${maxFiles} files`)
      return
    }

    const newFiles = entries.filter(
      (entry): entry is DirectoryFileEntry => !entry.isDirectory,
    )

    // if it would exceed the max files, set the import error
    const totalFiles = values.length + newFiles.length
    if (maxFiles && totalFiles > maxFiles) {
      setImportError(`You cannot select more than ${maxFiles} files`)
      return
    } else {
      setImportError(null)
    }

    setValues((prev) => [
      ...prev.filter((v) => !entries.some((entry) => entry.path === v.path)),
      ...newFiles,
    ])
  }

  const handleClearSelection = () => {
    setImportError(null)
    setValues([])
  }

  const handleValueSelect = (val: string) => {
    setImportError(null)
    if (val.endsWith("/")) {
      setCurrentSearchDirectory(val)
      return
    }

    const selectedEntry = entries.find(
      (e) => e.path === val,
    ) as DirectoryFileEntry
    if (values.some((v) => v.path === selectedEntry.path)) {
      setValues((prev) => prev.filter((v) => v.path !== selectedEntry.path))
      return
    }

    if (maxFiles && values.length >= maxFiles) {
      setImportError(`You cannot select more than ${maxFiles} files`)
      return
    }

    setValues((prev) => [...prev, selectedEntry])
  }

  const handleValueRemove = (val: string) => {
    setImportError(null)
    setValues((prev) => prev.filter((v) => v.path !== val))
  }

  const handleGoUp = () => {
    if (!currentSearchDirectory) return
    const parent = parentDir(currentSearchDirectory)
    setCurrentSearchDirectory(parent)
  }

  const handleGoHome = () => {
    if (paths?.suggestedPath) {
      setCurrentSearchDirectory(paths.suggestedPath)
    }
  }

  const handleGoToDataDir = () => {
    if (paths?.dataDir) {
      setCurrentSearchDirectory(paths.dataDir)
    }
  }

  useEffect(() => {
    selectFirstOption()
    updateSelectedOptionIndex("selected")
    focusTarget()
  }, [focusTarget, entries, selectFirstOption, updateSelectedOptionIndex])

  const currentDirName = currentSearchDirectory
    ? basename(dirname(currentSearchDirectory).replace(/\/$/, ""))
    : ""

  const isAtRoot =
    currentSearchDirectory === "/" || currentSearchDirectory === ""

  const hasFiles = entries.some((e) => !e.isDirectory)

  const [isPendingImport, startImportTransition] = useTransition()

  const [importError, setImportError] = useState<string | null>(null)

  if (pathsLoading) {
    return (
      <Modal
        opened={isOpen}
        onClose={onClose}
        title="Import books from server"
        centered
        size="xl"
      >
        <div className="flex h-64 items-center justify-center">
          <Loader />
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      opened={isOpen}
      onClose={() => {
        setValues([])
        onClose()
      }}
      title="Import books from server"
      size="xl"
      classNames={{
        body: "flex h-[calc(100%-60px)]  flex-col",
      }}
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <Combobox
          store={combobox}
          onOptionSubmit={handleValueSelect}
          disabled={actionIsPending}
        >
          <div className="sticky top-[60px] flex flex-col gap-2 bg-white dark:bg-neutral-800">
            <div className="mb-1 flex flex-wrap items-center gap-2 md:flex-nowrap">
              <Tooltip label="Go up one folder">
                <ActionIcon
                  variant="light"
                  size="sm"
                  disabled={isAtRoot || actionIsPending}
                  onClick={handleGoUp}
                  aria-label="Go up one folder"
                >
                  <IconChevronUp size={14} />
                </ActionIcon>
              </Tooltip>
              <Tooltip label="Go to suggested folder">
                <ActionIcon
                  variant="light"
                  size="sm"
                  disabled={actionIsPending}
                  onClick={handleGoHome}
                  aria-label="Go to suggested folder"
                >
                  <IconHome size={14} />
                </ActionIcon>
              </Tooltip>
              <Tooltip label="Go to data directory">
                <ActionIcon
                  variant="light"
                  size="sm"
                  disabled={actionIsPending}
                  onClick={handleGoToDataDir}
                  aria-label="Go to data directory"
                >
                  <IconDatabase size={14} />
                </ActionIcon>
              </Tooltip>
              <div className="h-4 w-px bg-gray-300 dark:bg-neutral-500" />
              {currentDirName && (
                <div className="line-clamp-1 flex max-w-full items-center gap-2 truncate whitespace-nowrap">
                  <IconFolderOpen
                    size={14}
                    className="size-4 grow text-gray-500 dark:text-neutral-400"
                  />
                  <Text
                    size="xs"
                    className="truncate text-gray-500 dark:text-neutral-400"
                  >
                    {currentDirName}
                  </Text>
                </div>
              )}
              {actionIsPending && <Loader size="xs" />}
            </div>

            <Combobox.EventsTarget>
              <TextInput
                ref={inputRef}
                size="sm"
                classNames={{ root: "!my-0" }}
                placeholder="Type to filter or enter a path..."
                value={currentSearchDirectory ?? ""}
                onChange={(event) => {
                  setCurrentSearchDirectory(event.currentTarget.value)
                }}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !currentSearchDirectory) {
                    return
                  }
                  if (
                    event.key === "Backspace" &&
                    currentSearchDirectory &&
                    basename(currentSearchDirectory) === ""
                  ) {
                    event.preventDefault()
                    handleGoUp()
                  }
                }}
                rightSection={actionIsPending ? <Loader size="xs" /> : null}
              />
            </Combobox.EventsTarget>
            {values.length > 0 && (
              <div className="mt-1 max-h-20 overflow-auto">
                <Pill.Group>
                  {values.map((entry) => (
                    <Pill
                      key={entry.path}
                      size="xs"
                      withRemoveButton
                      onRemove={() => {
                        handleValueRemove(entry.path)
                      }}
                    >
                      {entry.name}
                    </Pill>
                  ))}
                </Pill.Group>
              </div>
            )}
            <Group justify="space-between" className="my-1">
              <Group gap="xs">
                <Button
                  variant="subtle"
                  size="compact-xs"
                  onClick={handleSelectAll}
                  disabled={
                    actionIsPending || !hasFiles || entries.length === 0
                  }
                >
                  Select all
                </Button>
                {values.length > 0 && (
                  <Button
                    variant="subtle"
                    size="compact-xs"
                    color="red"
                    onClick={handleClearSelection}
                    leftSection={<IconX size={12} />}
                  >
                    Clear
                  </Button>
                )}
              </Group>
              {values.length > 0 && (
                <Text size="xs" c="dimmed">
                  {values.length} selected
                </Text>
              )}
            </Group>
          </div>

          <Combobox.Options className="min-h-0 flex-1 overflow-auto">
            {entries.length === 0 && !actionIsPending && (
              <div className="flex h-full items-center justify-center">
                <Text size="sm" c="dimmed">
                  No files or folders found
                </Text>
              </div>
            )}
            {entries.map((entry) => {
              const isActive = values.some((value) => value.path === entry.path)
              return (
                <Combobox.Option
                  key={entry.name}
                  active={isActive}
                  value={entry.path}
                  className={cn({
                    ["text-gray-300"]:
                      maxFiles &&
                      values.length >= maxFiles &&
                      !isActive &&
                      !entry.isDirectory,
                  })}
                >
                  <Group gap="sm">
                    <IconCheck
                      size={14}
                      className={cx({
                        invisible: values.every(
                          (value) => value.path !== entry.path,
                        ),
                      })}
                    />
                    {entry.isDirectory ? (
                      <IconFolder size={14} />
                    ) : (
                      <IconFile size={14} />
                    )}
                    <Text size="sm" className="flex-1">
                      {entry.name}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {entry.isDirectory ? "" : formatBytes(entry.size)}
                    </Text>
                  </Group>
                </Combobox.Option>
              )
            })}
          </Combobox.Options>
        </Combobox>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-2 -mb-4 border-t bg-white px-4 py-3 dark:border-neutral-500 dark:bg-neutral-800">
        <Group justify="flex-end">
          {importError ? (
            <Text size="xs" c="red">
              {importError}
            </Text>
          ) : (
            <div />
          )}
          <Button
            variant="filled"
            disabled={isPendingImport || values.length === 0}
            loading={isPendingImport}
            onClick={() => {
              startImportTransition(async () => {
                const result = await importAction(values)
                if (result?.error) {
                  setImportError(result.error)
                  return
                }

                setValues([])
                onClose()
              })
            }}
          >
            Import {values.length > 0 ? `(${values.length})` : ""}
          </Button>
        </Group>
      </div>
    </Modal>
  )
}

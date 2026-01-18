"use client"

import {
  ActionIcon,
  Anchor,
  Button,
  Checkbox,
  Combobox,
  Group,
  Loader,
  Menu,
  Modal,
  Pill,
  Stack,
  Text,
  TextInput,
  Tooltip,
  useCombobox,
} from "@mantine/core"
import {
  IconBook2,
  IconChevronRight,
  IconCloudUpload,
  IconDownload,
  IconFileImport,
  IconHeadphonesFilled,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react"
import Uppy, { type Meta, type UppyFile } from "@uppy/core"
import "@uppy/core/dist/style.min.css"
import "@uppy/dashboard/dist/style.min.css"
import Dashboard from "@uppy/react/lib/Dashboard"
import useUppyEvent from "@uppy/react/lib/useUppyEvent"
import useUppyState from "@uppy/react/lib/useUppyState"
import Tus from "@uppy/tus"
import { matchSorter } from "match-sorter"
import { lookup } from "mime-types"
import { useEffect, useMemo, useState } from "react"

import {
  type DirectoryEntry,
  type DirectoryFileEntry,
  listDirectoryAction,
} from "@/actions/listDirectoryAction"
import { IconReadaloud } from "@/components/icons/IconReadaloud"
import { type BookWithRelations } from "@/database/books"
import {
  getDownloadUrl,
  useCheckBookFilesExistQuery,
  useDeleteBookFileMutation,
  useGetMaxUploadChunkSizeQuery,
  useImportBookFileMutation,
} from "@/store/api"
import { formatBytes } from "@/strings"
import { type UUID } from "@/uuid"

type FileType = "ebook" | "audiobook" | "readaloud"

interface FileTypeConfig {
  label: string
  icon: React.ReactNode
  accept: string[] | null
  serverAccept: string
}

const fileTypeConfig: Record<FileType, FileTypeConfig> = {
  readaloud: {
    label: "Readaloud",
    icon: <IconReadaloud className="h-5 w-5" />,
    accept: ["application/epub+zip", ".epub"],
    serverAccept: ".epub",
  },
  ebook: {
    label: "E-book",
    icon: <IconBook2 size={20} />,
    accept: ["application/epub+zip", ".epub"],
    serverAccept: ".epub",
  },
  audiobook: {
    label: "Audiobook",
    icon: <IconHeadphonesFilled size={20} />,
    accept: null,
    serverAccept: ".m4b,.m4a,.zip,audio/*,video/*",
  },
}

function dirname(path: string) {
  const segments = path.split("/")
  const dirSegments = segments.slice(0, -1)
  return [...dirSegments, ""].join("/")
}

function basename(path: string) {
  const segments = path.split("/")
  return segments[segments.length - 1] ?? ""
}

function useListDirectoryAction(
  currentSearchDirectory: string,
  accept: string,
) {
  const fileTypes = useMemo(() => accept.split(","), [accept])
  const [entries, setEntries] = useState<DirectoryEntry[]>([])
  const [actionIsPending, setActionIsPending] = useState(false)

  useEffect(() => {
    setActionIsPending(true)
    void listDirectoryAction(dirname(currentSearchDirectory)).then(
      (result: { directory: string; entries: DirectoryEntry[] }) => {
        const filtered = result.entries.filter((entry) => {
          if (entry.isDirectory) return true
          return fileTypes.some((type) => {
            if (type.startsWith(".")) {
              return entry.name.endsWith(type)
            }
            const contentType = lookup(entry.name)
            if (!contentType) return false
            if (type.endsWith("/*")) {
              return contentType.startsWith(type.slice(0, type.length - 1))
            }
            return contentType === type
          })
        })
        setEntries(filtered)
        setActionIsPending(false)
      },
    )
  }, [currentSearchDirectory, fileTypes])

  const matchedEntries = useMemo(() => {
    return matchSorter(entries, basename(currentSearchDirectory), {
      keys: ["name"],
    })
  }, [currentSearchDirectory, entries])

  return { entries: matchedEntries, actionIsPending }
}

interface DeleteModalProps {
  bookUuid: UUID
  type: FileType
  filepath: string | null | undefined
  isOpen: boolean
  onClose: () => void
}

function DeleteModal({
  bookUuid,
  type,
  filepath,
  isOpen,
  onClose,
}: DeleteModalProps) {
  const [deleteBookFile, { isLoading }] = useDeleteBookFileMutation()
  const [deleteFromDisk, setDeleteFromDisk] = useState(false)
  const config = fileTypeConfig[type]

  async function handleDelete() {
    await deleteBookFile({ uuid: bookUuid, type, deleteFromDisk })
    setDeleteFromDisk(false)
    onClose()
  }

  function handleClose() {
    setDeleteFromDisk(false)
    onClose()
  }

  return (
    <Modal
      opened={isOpen}
      onClose={handleClose}
      title={`Remove ${config.label}?`}
      centered
      size="sm"
    >
      <Stack>
        <Text size="sm">
          This will remove the {config.label.toLowerCase()} from this book.
        </Text>
        {filepath && (
          <Checkbox
            label="Also delete file from disk"
            description={filepath}
            checked={deleteFromDisk}
            onChange={(e) => {
              setDeleteFromDisk(e.currentTarget.checked)
            }}
          />
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            color="red"
            onClick={() => {
              void handleDelete()
            }}
            loading={isLoading}
          >
            Remove
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

interface UploadModalProps {
  bookUuid: UUID
  type: FileType
  currentFilepath: string | null | undefined
  isOpen: boolean
  onClose: () => void
}

function UploadModal({
  bookUuid,
  type,
  currentFilepath,
  isOpen,
  onClose,
}: UploadModalProps) {
  const { data, isLoading } = useGetMaxUploadChunkSizeQuery()
  const maxUploadChunkSize = data?.maxUploadChunkSize
  const config = fileTypeConfig[type]
  const [deleteOldFile, setDeleteOldFile] = useState(false)
  const [replaceMetadata, setReplaceMetadata] = useState(false)

  const tusEndpoint = useMemo(
    () =>
      typeof window === "undefined"
        ? `/api/v2/books/${bookUuid}/upload/${type}`
        : new URL(
            `/api/v2/books/${bookUuid}/upload/${type}`,
            window.location.origin,
          ).toString(),
    [bookUuid, type],
  )

  const [uppy, setUppy] = useState(() =>
    new Uppy({
      restrictions: {
        maxNumberOfFiles: type === "audiobook" ? null : 1,
        allowedFileTypes: config.accept,
      },
    }).use(Tus, {
      endpoint: tusEndpoint,
      withCredentials: true,
      ...(maxUploadChunkSize && { chunkSize: maxUploadChunkSize }),
    }),
  )

  useEffect(() => {
    if (isLoading) return

    const newUppy = new Uppy({
      restrictions: {
        maxNumberOfFiles: type === "audiobook" ? null : 1,
        allowedFileTypes: config.accept,
      },
    }).use(Tus, {
      endpoint: tusEndpoint,
      withCredentials: true,
      ...(maxUploadChunkSize && { chunkSize: maxUploadChunkSize }),
    })

    setUppy(newUppy)

    return () => {
      newUppy.cancelAll()
    }
  }, [isLoading, maxUploadChunkSize, tusEndpoint, type, config.accept])

  const [isComplete, setIsComplete] = useState(false)

  useUppyEvent(uppy, "complete", () => {
    setIsComplete(true)
  })

  function handleUpload() {
    if (isComplete) {
      uppy.cancelAll()
      setIsComplete(false)
      setDeleteOldFile(false)
      setReplaceMetadata(false)
      onClose()
      return
    }

    function addFileMeta(file: UppyFile<Meta, Record<string, unknown>>) {
      file.meta["bookUuid"] = bookUuid
      file.meta["deleteOldFile"] = deleteOldFile ? "true" : "false"
      file.meta["replaceMetadata"] = replaceMetadata ? "true" : "false"
    }

    uppy.getFiles().forEach(addFileMeta)
    uppy.upload().catch((e: unknown) => {
      console.error(e)
    })
  }

  function handleClose() {
    uppy.cancelAll()
    setIsComplete(false)
    setDeleteOldFile(false)
    setReplaceMetadata(false)
    onClose()
  }

  const filesRecord = useUppyState(uppy, (state) => state.files)
  const files = useMemo(() => Object.values(filesRecord), [filesRecord])
  const isReplacing = !!currentFilepath

  return (
    <Modal
      opened={isOpen}
      onClose={handleClose}
      title={isReplacing ? `Replace ${config.label}` : `Upload ${config.label}`}
      centered
      size="lg"
    >
      <Stack>
        {isReplacing && (
          <>
            <Checkbox
              label="Delete existing file from disk"
              description={currentFilepath}
              checked={deleteOldFile}
              onChange={(e) => {
                setDeleteOldFile(e.currentTarget.checked)
              }}
            />
            <Checkbox
              label="Replace metadata from new file"
              description="Overwrite title, authors, and other metadata with values from the new file"
              checked={replaceMetadata}
              onChange={(e) => {
                setReplaceMetadata(e.currentTarget.checked)
              }}
            />
          </>
        )}
        <Dashboard
          uppy={uppy}
          height={300}
          showProgressDetails
          hideUploadButton
          singleFileFullScreen={false}
          proudlyDisplayPoweredByUppy={false}
          disableThumbnailGenerator
          fileManagerSelectionType={type === "audiobook" ? "both" : "files"}
        />
        <Button disabled={!files.length} onClick={handleUpload}>
          {isComplete ? "Done" : "Upload"}
        </Button>
      </Stack>
    </Modal>
  )
}

interface ImportModalProps {
  bookUuid: UUID
  type: FileType
  currentFilepath: string | null | undefined
  isOpen: boolean
  onClose: () => void
}

function ImportModal({
  bookUuid,
  type,
  currentFilepath,
  isOpen,
  onClose,
}: ImportModalProps) {
  const [importBookFile, { isLoading }] = useImportBookFileMutation()
  const config = fileTypeConfig[type]
  const combobox = useCombobox()
  const { updateSelectedOptionIndex, selectFirstOption, focusTarget } = combobox
  const [deleteOldFile, setDeleteOldFile] = useState(false)
  const [replaceMetadata, setReplaceMetadata] = useState(false)

  const [currentSearchDirectory, setCurrentSearchDirectory] = useState("/")
  const [selectedFile, setSelectedFile] = useState<DirectoryFileEntry | null>(
    null,
  )

  const { entries, actionIsPending } = useListDirectoryAction(
    currentSearchDirectory,
    config.serverAccept,
  )

  useEffect(() => {
    selectFirstOption()
    updateSelectedOptionIndex("selected")
    focusTarget()
  }, [focusTarget, entries, selectFirstOption, updateSelectedOptionIndex])

  function handleValueSelect(val: string) {
    if (val.endsWith("/")) {
      setCurrentSearchDirectory(val)
      return
    }
    const entry = entries.find((e) => e.path === val)
    if (entry && !entry.isDirectory) {
      setSelectedFile(entry)
    }
  }

  async function handleImport() {
    if (!selectedFile) return

    await importBookFile({
      uuid: bookUuid,
      type,
      path: selectedFile.path,
      deleteOldFile,
      replaceMetadata,
    })
    handleClose()
  }

  function handleClose() {
    setCurrentSearchDirectory("/")
    setSelectedFile(null)
    setDeleteOldFile(false)
    setReplaceMetadata(false)
    onClose()
  }

  const isReplacing = !!currentFilepath

  return (
    <Modal
      opened={isOpen}
      onClose={handleClose}
      title={
        isReplacing
          ? `Replace ${config.label} from server`
          : `Import ${config.label} from server`
      }
      centered
      size="lg"
    >
      <Stack>
        {isReplacing && (
          <>
            <Checkbox
              label="Delete existing file from disk"
              description={currentFilepath}
              checked={deleteOldFile}
              onChange={(e) => {
                setDeleteOldFile(e.currentTarget.checked)
              }}
            />
            <Checkbox
              label="Replace metadata from new file"
              description="Overwrite title, authors, and other metadata with values from the new file"
              checked={replaceMetadata}
              onChange={(e) => {
                setReplaceMetadata(e.currentTarget.checked)
              }}
            />
          </>
        )}
        <Combobox
          store={combobox}
          onOptionSubmit={handleValueSelect}
          disabled={actionIsPending}
        >
          {selectedFile && (
            <Pill.Group>
              <Pill
                withRemoveButton
                onRemove={() => {
                  setSelectedFile(null)
                }}
              >
                {selectedFile.name}
              </Pill>
            </Pill.Group>
          )}
          <Combobox.EventsTarget>
            <TextInput
              placeholder="Browse server files..."
              value={currentSearchDirectory}
              onChange={(e) => {
                setCurrentSearchDirectory(e.currentTarget.value)
              }}
            />
          </Combobox.EventsTarget>
          <Combobox.Options className="max-h-64 overflow-auto">
            {entries.map((entry) => (
              <Combobox.Option
                key={entry.path}
                value={entry.path}
                active={selectedFile?.path === entry.path}
              >
                <Group gap="xs">
                  <Text size="sm">{entry.name}</Text>
                  {!entry.isDirectory && (
                    <Text size="xs" c="dimmed">
                      {formatBytes(entry.size)}
                    </Text>
                  )}
                </Group>
              </Combobox.Option>
            ))}
          </Combobox.Options>
        </Combobox>
        <Button
          disabled={!selectedFile || isLoading}
          onClick={() => {
            void handleImport()
          }}
          loading={isLoading}
        >
          Import
        </Button>
      </Stack>
    </Modal>
  )
}

interface FileRowProps {
  bookUuid: UUID
  type: FileType
  filepath: string | null | undefined
  exists: boolean | undefined
  isCheckingExists: boolean
  canEdit: boolean
  onUploadClick: () => void
  onImportClick: () => void
  onDeleteClick: () => void
}

function FileRow({
  bookUuid,
  type,
  filepath,
  exists,
  isCheckingExists,
  canEdit,
  onUploadClick,
  onImportClick,
  onDeleteClick,
}: FileRowProps) {
  const config = fileTypeConfig[type]
  const isMissing = exists === false

  return (
    <Group gap="sm" wrap="nowrap" className="min-w-0">
      <Tooltip label={config.label}>
        <span className="flex shrink-0 items-center text-gray-500">
          {config.icon}
        </span>
      </Tooltip>
      <Text
        className="min-w-0 flex-1 truncate"
        c={isMissing ? "red" : "inherit"}
        title={filepath ?? undefined}
      >
        {filepath}
      </Text>
      {isCheckingExists && <Loader size={12} className="ml-2 inline" />}
      {!isCheckingExists && isMissing && " (missing)"}
      <Group gap={4} wrap="nowrap" className="shrink-0">
        <Tooltip label="Download">
          <Anchor href={getDownloadUrl(bookUuid, type)}>
            <ActionIcon variant="subtle" color="gray" size="md">
              <IconDownload size={18} />
            </ActionIcon>
          </Anchor>
        </Tooltip>
        {canEdit && (
          <>
            <Menu shadow="sm" position="bottom-end">
              <Menu.Target>
                <Tooltip label="Replace">
                  <ActionIcon variant="subtle" color="gray" size="md">
                    <IconCloudUpload size={18} />
                  </ActionIcon>
                </Tooltip>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  leftSection={<IconCloudUpload size={16} />}
                  onClick={onUploadClick}
                >
                  Upload new file
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconFileImport size={16} />}
                  onClick={onImportClick}
                >
                  Import from server
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <Tooltip label="Remove">
              <ActionIcon
                variant="subtle"
                color="red"
                size="md"
                onClick={onDeleteClick}
              >
                <IconTrash size={18} />
              </ActionIcon>
            </Tooltip>
          </>
        )}
      </Group>
    </Group>
  )
}

type ModalState =
  | { mode: "upload"; type: FileType }
  | { mode: "import"; type: FileType }
  | { mode: "delete"; type: FileType }
  | null

interface Props {
  book: BookWithRelations
  canEdit: boolean
}

export function BookFileManager({ book, canEdit }: Props) {
  const [modalState, setModalState] = useState<ModalState>(null)
  const { data: fileStatus, isLoading: isCheckingExists } =
    useCheckBookFilesExistQuery({ uuid: book.uuid })

  function openUpload(type: FileType) {
    setModalState({ mode: "upload", type })
  }

  function openImport(type: FileType) {
    setModalState({ mode: "import", type })
  }

  function openDelete(type: FileType) {
    setModalState({ mode: "delete", type })
  }

  function closeModal() {
    setModalState(null)
  }

  const hasReadaloud = !!book.readaloud?.filepath
  const hasEbook = !!book.ebook
  const hasAudiobook = !!book.audiobook

  const missingTypes: FileType[] = []
  if (!hasReadaloud) missingTypes.push("readaloud")
  if (!hasEbook) missingTypes.push("ebook")
  if (!hasAudiobook) missingTypes.push("audiobook")

  const hasAnyFile = hasReadaloud || hasEbook || hasAudiobook

  const activeType = modalState?.type ?? "ebook"
  const activeFilepath =
    activeType === "readaloud"
      ? book.readaloud?.filepath
      : activeType === "ebook"
        ? book.ebook?.filepath
        : book.audiobook?.filepath

  return (
    <>
      <UploadModal
        bookUuid={book.uuid}
        type={activeType}
        currentFilepath={activeFilepath}
        isOpen={modalState?.mode === "upload"}
        onClose={closeModal}
      />

      <ImportModal
        bookUuid={book.uuid}
        type={activeType}
        currentFilepath={activeFilepath}
        isOpen={modalState?.mode === "import"}
        onClose={closeModal}
      />

      <DeleteModal
        bookUuid={book.uuid}
        type={activeType}
        filepath={activeFilepath}
        isOpen={modalState?.mode === "delete"}
        onClose={closeModal}
      />

      <Stack gap="xs">
        <Group justify="space-between" align="center">
          <Text fw={500}>Files</Text>
          {canEdit && missingTypes.length > 0 && (
            <Menu shadow="sm" position="bottom-end" trigger="hover">
              <Menu.Target>
                <ActionIcon variant="subtle" size="md">
                  <IconPlus size={20} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {missingTypes.map((fileType) => (
                  <Menu key={fileType} trigger="hover" position="left-start">
                    <Menu.Target>
                      <Menu.Item
                        leftSection={fileTypeConfig[fileType].icon}
                        rightSection={<IconChevronRight size={14} />}
                      >
                        Add {fileTypeConfig[fileType].label.toLowerCase()}
                      </Menu.Item>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<IconCloudUpload size={16} />}
                        onClick={() => {
                          openUpload(fileType)
                        }}
                      >
                        Upload
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconFileImport size={16} />}
                        onClick={() => {
                          openImport(fileType)
                        }}
                      >
                        Import from server
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>

        {!hasAnyFile && <Text c="dimmed">No files yet</Text>}

        {hasReadaloud && (
          <FileRow
            bookUuid={book.uuid}
            type="readaloud"
            filepath={book.readaloud?.filepath}
            exists={fileStatus?.readaloud}
            isCheckingExists={isCheckingExists}
            canEdit={canEdit}
            onUploadClick={() => {
              openUpload("readaloud")
            }}
            onImportClick={() => {
              openImport("readaloud")
            }}
            onDeleteClick={() => {
              openDelete("readaloud")
            }}
          />
        )}
        {hasEbook && (
          <FileRow
            bookUuid={book.uuid}
            type="ebook"
            filepath={book.ebook?.filepath}
            exists={fileStatus?.ebook}
            isCheckingExists={isCheckingExists}
            canEdit={canEdit}
            onUploadClick={() => {
              openUpload("ebook")
            }}
            onImportClick={() => {
              openImport("ebook")
            }}
            onDeleteClick={() => {
              openDelete("ebook")
            }}
          />
        )}
        {hasAudiobook && (
          <FileRow
            bookUuid={book.uuid}
            type="audiobook"
            filepath={book.audiobook?.filepath}
            exists={fileStatus?.audiobook}
            isCheckingExists={isCheckingExists}
            canEdit={canEdit}
            onUploadClick={() => {
              openUpload("audiobook")
            }}
            onImportClick={() => {
              openImport("audiobook")
            }}
            onDeleteClick={() => {
              openDelete("audiobook")
            }}
          />
        )}
      </Stack>
    </>
  )
}

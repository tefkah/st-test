"use client"

import {
  ActionIcon,
  Anchor,
  Button,
  Checkbox,
  Group,
  Loader,
  Menu,
  Modal,
  Stack,
  Text,
  Tooltip,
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
import { useEffect, useMemo, useState } from "react"

import { type DirectoryFileEntry } from "@/actions/listDirectoryAction"
import { MetadataMergeModal } from "@/components/books/MetadataMergeModal"
import { IconReadaloud } from "@/components/icons/IconReadaloud"
import {
  type BookRelationsUpdate,
  type BookUpdate,
  type BookWithRelations,
} from "@/database/books"
import {
  getDownloadUrl,
  useCheckBookFilesExistQuery,
  useDeleteBookFileMutation,
  useGetMaxUploadChunkSizeQuery,
  useImportBookFileMutation,
  useLazyGetBookFilesMetadataQuery,
} from "@/store/api"
import { type UUID } from "@/uuid"

import { ImportServerBooksModal } from "./modals/ImportServerBooksModal"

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

interface ExtractedMetadata {
  update: BookUpdate | null
  relations: BookRelationsUpdate
}

interface UploadModalProps {
  book: BookWithRelations
  type: FileType
  currentFilepath: string | null | undefined
  isOpen: boolean
  onClose: () => void
}

function UploadModal({
  book,
  type,
  currentFilepath,
  isOpen,
  onClose,
}: UploadModalProps) {
  const { data, isLoading } = useGetMaxUploadChunkSizeQuery()
  const maxUploadChunkSize = data?.maxUploadChunkSize
  const config = fileTypeConfig[type]
  const [deleteOldFile, setDeleteOldFile] = useState(false)

  const [fetchMetadata] = useLazyGetBookFilesMetadataQuery()
  const [showMergeModal, setShowMergeModal] = useState(false)
  const [extractedMetadata, setExtractedMetadata] =
    useState<ExtractedMetadata | null>(null)

  const tusEndpoint = useMemo(
    () =>
      typeof window === "undefined"
        ? `/api/v2/books/${book.uuid}/upload/${type}`
        : new URL(
            `/api/v2/books/${book.uuid}/upload/${type}`,
            window.location.origin,
          ).toString(),
    [book.uuid, type],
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

  async function handleUpload() {
    if (isComplete) {
      // fetch extracted metadata and show merge modal
      const result = await fetchMetadata({ uuid: book.uuid })
      const metadata = result.data?.[type]
      if (metadata) {
        setExtractedMetadata(metadata)
        setShowMergeModal(true)
      } else {
        // no metadata extracted, just close
        handleClose()
      }
      return
    }

    function addFileMeta(file: UppyFile<Meta, Record<string, unknown>>) {
      file.meta["bookUuid"] = book.uuid
      file.meta["deleteOldFile"] = deleteOldFile ? "true" : "false"
      // never auto-replace metadata, we show merge modal instead
      file.meta["replaceMetadata"] = "false"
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
    setExtractedMetadata(null)
    onClose()
  }

  function handleMergeClose() {
    setShowMergeModal(false)
    handleClose()
  }

  const filesRecord = useUppyState(uppy, (state) => state.files)
  const files = useMemo(() => Object.values(filesRecord), [filesRecord])
  const isReplacing = !!currentFilepath

  return (
    <>
      <Modal
        opened={isOpen && !showMergeModal}
        onClose={handleClose}
        title={
          isReplacing ? `Replace ${config.label}` : `Upload ${config.label}`
        }
        centered
        size="lg"
      >
        <Stack>
          {isReplacing && (
            <Checkbox
              label="Delete existing file from disk"
              description={currentFilepath}
              checked={deleteOldFile}
              onChange={(e) => {
                setDeleteOldFile(e.currentTarget.checked)
              }}
            />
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
            {isComplete ? "Merge Metadata" : "Upload"}
          </Button>
        </Stack>
      </Modal>

      {extractedMetadata && (
        <MetadataMergeModal
          isOpen={showMergeModal}
          onClose={handleMergeClose}
          book={book}
          extractedMetadata={extractedMetadata}
          fileType={type}
        />
      )}
    </>
  )
}

interface ImportModalProps {
  book: BookWithRelations
  type: FileType
  currentFilepath: string | null | undefined
  isOpen: boolean
  onClose: () => void
}

function ImportModal({ book, type, isOpen, onClose }: ImportModalProps) {
  const [importBookFile] = useImportBookFileMutation()
  const [fetchMetadata] = useLazyGetBookFilesMetadataQuery()
  const [deleteOldFile, setDeleteOldFile] = useState(false)

  const [showMergeModal, setShowMergeModal] = useState(false)
  const [extractedMetadata, setExtractedMetadata] =
    useState<ExtractedMetadata | null>(null)

  async function handleImportAction(values: DirectoryFileEntry[]) {
    if (!values.length) return undefined

    const result = await importBookFile({
      uuid: book.uuid,
      type,
      paths: values.map((value) => value.path),
      deleteOldFile,
      replaceMetadata: false,
    })

    const error = result.error
    if (error) {
      const message =
        "data" in error
          ? (error.data as { message: string } | null)?.message
          : "error" in error
            ? error.error
            : null

      return { error: message ?? "An unknown error occurred" }
    }

    const metadataResult = await fetchMetadata({ uuid: book.uuid })
    const metadata = metadataResult.data?.[type]
    if (metadata) {
      setExtractedMetadata(metadata)
      setShowMergeModal(true)
    } else {
      handleClose()
    }

    return undefined
  }

  function handleClose() {
    setDeleteOldFile(false)
    onClose()
  }

  function handleMergeClose() {
    setShowMergeModal(false)
    handleClose()
  }

  return (
    <>
      <ImportServerBooksModal
        isOpen={isOpen}
        importAction={handleImportAction}
        onClose={handleClose}
        maxFiles={type === "audiobook" ? null : 1}
        types={[type === "readaloud" ? "ebook" : type]}
      />

      {extractedMetadata && (
        <MetadataMergeModal
          isOpen={showMergeModal}
          onClose={handleMergeClose}
          book={book}
          extractedMetadata={extractedMetadata}
          fileType={type}
        />
      )}
    </>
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
        book={book}
        type={activeType}
        currentFilepath={activeFilepath}
        isOpen={modalState?.mode === "upload"}
        onClose={closeModal}
      />

      <ImportModal
        book={book}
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

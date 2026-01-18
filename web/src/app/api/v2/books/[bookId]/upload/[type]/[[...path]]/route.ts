import { rm } from "node:fs/promises"

import { AsyncSemaphore } from "@esfx/async-semaphore"
import { FileStore } from "@tus/file-store"
import { Server } from "@tus/server"
import { lookup } from "mime-types"
import { type NextRequest } from "next/server"

import { Audiobook } from "@storyteller-platform/audiobook"
import { Epub } from "@storyteller-platform/epub"

import {
  handleAudiobookExistingBook,
  handleAudiobookExistingBookNoMetadata,
  handleEpubExistingBook,
  handleEpubExistingBookNoMetadata,
} from "@/app/api/v2/books/upload/[[...path]]/uploadHandlers"
import {
  getAudioCover,
  getEpubCover,
  writeExtractedAudiobookCover,
  writeExtractedEbookCover,
} from "@/assets/covers"
import {
  deleteBookAudiobook,
  deleteBookEbook,
  deleteBookReadaloud,
} from "@/assets/fs"
import { isAudioFile, isZipArchive, lookupAudioMime } from "@/audio"
import { withHasPermission } from "@/auth/auth"
import { getBook, getBookUuid, updateBook } from "@/database/books"
import { UPLOADS_DIR } from "@/directories"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"

export type FileType = "ebook" | "audiobook" | "readaloud"

type Params = Promise<{
  bookId: string
  type: FileType
  path?: string[]
}>

const mutex = new AsyncSemaphore(1)

function createTusServer(bookId: string, type: FileType) {
  return new Server({
    path: `/api/v2/books/${bookId}/upload/${type}`,
    respectForwardedHeaders: true,
    onResponseError(_req, err) {
      if ("status_code" in err && err.status_code === 404) {
        return undefined
      }
      logger.error(`Upload server encountered error`)
      logger.error(err)
      return undefined
    },
    datastore: new FileStore({ directory: UPLOADS_DIR }),
    namingFunction(_req, metadata) {
      const filename = metadata?.["filename"]
      if (!filename) return crypto.randomUUID()

      const ext = filename.split(".").pop()
      return ext ? `${crypto.randomUUID()}.${ext}` : crypto.randomUUID()
    },
    onUploadFinish: async (_req, upload) => {
      if (!upload.metadata) {
        return {
          status_code: 405,
          body: "Missing required file metadata: bookUuid, filename",
        }
      }

      await mutex.wait()

      try {
        const bookUuid = upload.metadata["bookUuid"] as UUID | undefined
        if (!bookUuid) {
          return {
            status_code: 405,
            body: "Missing required metadata: bookUuid",
          }
        }

        const filename = upload.metadata["filename"]
        if (!filename) {
          return {
            status_code: 405,
            body: "Missing required metadata: filename",
          }
        }

        const filetype =
          upload.metadata["filetype"] ??
          lookupAudioMime(filename) ??
          lookup(filename)

        const isEpub =
          filetype !== false &&
          (filetype.startsWith("application/epub") || filetype === "image/epub")

        const isAudiobook = isAudioFile(filename) || isZipArchive(filename)

        if ((type === "ebook" || type === "readaloud") && !isEpub) {
          return {
            status_code: 405,
            body: `Invalid upload type. Expected application/epub+zip or image/epub`,
          }
        }

        if (type === "audiobook" && !isAudiobook) {
          return {
            status_code: 405,
            body: `Invalid upload type. Expected audio/*, or video/mp4`,
          }
        }

        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const uploadPath = upload.storage!.path
        let book = await getBook(bookUuid)

        if (!book) {
          return {
            status_code: 404,
            body: `Book with id ${bookUuid} not found`,
          }
        }

        const deleteOldFile = upload.metadata["deleteOldFile"] === "true"
        const replaceMetadata = upload.metadata["replaceMetadata"] === "true"
        const isReplacing =
          (type === "ebook" && !!book.ebook) ||
          (type === "audiobook" && !!book.audiobook) ||
          (type === "readaloud" && !!book.readaloud)

        // delete old file and cover if replacing
        if (isReplacing) {
          switch (type) {
            case "ebook":
              await deleteBookEbook(book, {
                deleteFromDisk: deleteOldFile,
                deleteCover: true,
              })
              break
            case "audiobook":
              await deleteBookAudiobook(book, {
                deleteFromDisk: deleteOldFile,
                deleteCover: true,
              })
              break
            case "readaloud":
              await deleteBookReadaloud(book, {
                deleteFromDisk: deleteOldFile,
                deleteCover: true,
              })
              break
          }
          book = await getBook(bookUuid)
          if (!book) {
            return {
              status_code: 500,
              body: `Book disappeared after deletion`,
            }
          }
        }

        if (type === "ebook" || type === "readaloud") {
          using epub = await Epub.from(uploadPath)
          const manifest = await epub.getManifest()
          const isAligned = Object.values(manifest).some(
            (item) => item.mediaOverlay,
          )

          if (replaceMetadata || !isReplacing) {
            book = await handleEpubExistingBook(
              book,
              uploadPath,
              epub,
              isAligned,
            )
          } else {
            book = await handleEpubExistingBookNoMetadata(
              book,
              uploadPath,
              isAligned,
            )
          }

          const epubCover = await getEpubCover(book)
          if (epubCover) {
            await writeExtractedEbookCover(
              book,
              epubCover.filename,
              epubCover.data,
            )
          }
          if (isAligned) {
            const audioCover = await getAudioCover(book)
            if (audioCover) {
              await writeExtractedAudiobookCover(
                book,
                audioCover.filename,
                audioCover.data,
              )
            }
          }
        }

        if (isAudiobook) {
          const relativePath =
            upload.metadata["relativePath"] === "null" ||
            !upload.metadata["relativePath"]
              ? filename
              : upload.metadata["relativePath"]

          using audiobook = await Audiobook.from(uploadPath)
          if (replaceMetadata || !isReplacing) {
            book = await handleAudiobookExistingBook(
              book,
              relativePath,
              uploadPath,
              audiobook,
            )
          } else {
            book = await handleAudiobookExistingBookNoMetadata(
              book,
              relativePath,
              uploadPath,
            )
          }
          audiobook.discardAndClose()

          const audioCover = await getAudioCover(book)
          if (audioCover) {
            await writeExtractedAudiobookCover(
              book,
              audioCover.filename,
              audioCover.data,
            )
          }
        }

        return {}
      } catch (e) {
        logger.error(e)
        throw e
      } finally {
        if (upload.storage?.path) {
          await rm(upload.storage.path, { force: true })
          await rm(`${upload.storage.path}.json`, { force: true })
        }
        mutex.release()
      }
    },
  })
}

async function handleTusRequest(
  req: NextRequest,
  bookId: string,
  type: FileType,
) {
  const server = createTusServer(bookId, type)
  return server.handleWeb(req)
}

export const GET = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId, type } = await context.params
  return handleTusRequest(req, bookId, type)
})

export const PATCH = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId, type } = await context.params
  return handleTusRequest(req, bookId, type)
})

export const POST = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId, type } = await context.params
  return handleTusRequest(req, bookId, type)
})

export const OPTIONS = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId, type } = await context.params
  return handleTusRequest(req, bookId, type)
})

export const HEAD = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId, type } = await context.params
  return handleTusRequest(req, bookId, type)
})

export const DELETE = withHasPermission<Params>("bookUpdate")(async (
  request,
  context,
) => {
  const { bookId, type, path } = await context.params

  // if there's a path segment, this is a TUS delete request for an upload
  if (path && path.length > 0) {
    return handleTusRequest(request, bookId, type)
  }

  const bookUuid = await getBookUuid(bookId)
  const book = await getBook(bookUuid, request.auth.user.id)

  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const deleteFromDisk =
    request.nextUrl.searchParams.get("deleteFromDisk") === "true"

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (!type || !["ebook", "audiobook", "readaloud"].includes(type)) {
    return Response.json(
      {
        message:
          "Missing or invalid query parameter: type (ebook, audiobook, readaloud)",
      },
      { status: 400 },
    )
  }

  try {
    switch (type) {
      case "ebook":
        await deleteBookEbook(book, { deleteFromDisk })
        break
      case "audiobook":
        await deleteBookAudiobook(book, { deleteFromDisk })
        break
      case "readaloud":
        await deleteBookReadaloud(book, { deleteFromDisk })
        break
    }
  } catch (e) {
    logger.error(`Failed to delete ${type} for book ${bookId}`)
    logger.error(e)
    return Response.json(
      {
        message: `Failed to delete ${type}: ${e instanceof Error ? e.message : "Unknown error"}`,
      },
      { status: 500 },
    )
  }

  const updated = await updateBook(book.uuid, null, {}, request.auth.user.id)

  return Response.json(updated)
})

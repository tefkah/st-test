import { rm, stat } from "node:fs/promises"
import { basename, extname } from "node:path"

import { AsyncSemaphore } from "@esfx/async-semaphore"
import { FileStore } from "@tus/file-store"
import { Server } from "@tus/server"
import { lookup } from "mime-types"
import { type NextRequest } from "next/server"

import { Audiobook } from "@storyteller-platform/audiobook"
import { Epub } from "@storyteller-platform/epub"

import {
  handleAudiobookExistingBook,
  handleEpubExistingBook,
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

type Params = Promise<{
  bookId: string
  path?: string[]
}>

type FileType = "ebook" | "audiobook" | "readaloud"

const mutex = new AsyncSemaphore(1)

function createTusServer(bookId: string) {
  return new Server({
    path: `/api/v2/books/${bookId}/upload`,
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

        if (!isEpub && !isAudiobook) {
          return {
            status_code: 405,
            body: `Invalid upload type. Expected application/epub+zip, audio/*, or video/mp4`,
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

        if (isEpub) {
          using epub = await Epub.from(uploadPath)
          const manifest = await epub.getManifest()
          const isAligned = Object.values(manifest).some(
            (item) => item.mediaOverlay,
          )

          book = await handleEpubExistingBook(book, uploadPath, epub, isAligned)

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
          book = await handleAudiobookExistingBook(
            book,
            relativePath,
            uploadPath,
            audiobook,
          )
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

async function handleTusRequest(req: NextRequest, bookId: string) {
  const server = createTusServer(bookId)
  return server.handleWeb(req)
}

export const GET = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId } = await context.params
  return handleTusRequest(req, bookId)
})

export const PATCH = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId } = await context.params
  return handleTusRequest(req, bookId)
})

export const POST = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId } = await context.params
  return handleTusRequest(req, bookId)
})

export const OPTIONS = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId } = await context.params
  return handleTusRequest(req, bookId)
})

export const HEAD = withHasPermission<Params>("bookUpdate")(async (
  req,
  context,
) => {
  const { bookId } = await context.params
  return handleTusRequest(req, bookId)
})

export const DELETE = withHasPermission<Params>("bookUpdate")(async (
  request,
  context,
) => {
  const { bookId, path } = await context.params

  // if there's a path segment, this is a TUS delete request for an upload
  if (path && path.length > 0) {
    return handleTusRequest(request, bookId)
  }

  const bookUuid = await getBookUuid(bookId)
  const book = await getBook(bookUuid, request.auth.user.id)

  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const fileType = request.nextUrl.searchParams.get("type") as FileType | null
  const deleteFromDisk =
    request.nextUrl.searchParams.get("deleteFromDisk") === "true"

  if (!fileType || !["ebook", "audiobook", "readaloud"].includes(fileType)) {
    return Response.json(
      {
        message:
          "Missing or invalid query parameter: type (ebook, audiobook, readaloud)",
      },
      { status: 400 },
    )
  }

  try {
    switch (fileType) {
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
    logger.error(`Failed to delete ${fileType} for book ${bookId}`)
    logger.error(e)
    return Response.json(
      {
        message: `Failed to delete ${fileType}: ${e instanceof Error ? e.message : "Unknown error"}`,
      },
      { status: 500 },
    )
  }

  const updated = await updateBook(book.uuid, null, {}, request.auth.user.id)

  return Response.json(updated)
})

/**
 * @summary Import a file from the server filesystem for an existing book
 * @desc Associates a file path on the server with this book. Use query params:
 *       - type: ebook | audiobook | readaloud
 *       - path: absolute path to the file on the server
 *       - deleteOldFile: whether to delete the old file from disk (default: false)
 */
export const PUT = withHasPermission<Params>("bookUpdate")(async (
  request,
  context,
) => {
  const { bookId } = await context.params
  const bookUuid = await getBookUuid(bookId)
  let book = await getBook(bookUuid, request.auth.user.id)

  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const body = (await request.json()) as {
    type: FileType
    path: string
    deleteOldFile?: boolean
  }

  const { type, path: filepath, deleteOldFile = false } = body

  if (!["ebook", "audiobook", "readaloud"].includes(type)) {
    return Response.json(
      {
        message: "Missing or invalid field: type (ebook, audiobook, readaloud)",
      },
      { status: 400 },
    )
  }

  if (!filepath) {
    return Response.json(
      { message: "Missing required field: path" },
      { status: 400 },
    )
  }

  // verify the file exists
  try {
    await stat(filepath)
  } catch {
    return Response.json(
      { message: `File not found: ${filepath}` },
      { status: 404 },
    )
  }

  try {
    const filename = basename(filepath)
    const ext = extname(filepath).toLowerCase()

    // delete old file if requested
    if (deleteOldFile) {
      switch (type) {
        case "ebook":
          if (book.ebook) await deleteBookEbook(book, { deleteFromDisk: true })
          break
        case "audiobook":
          if (book.audiobook)
            await deleteBookAudiobook(book, { deleteFromDisk: true })
          break
        case "readaloud":
          if (book.readaloud)
            await deleteBookReadaloud(book, { deleteFromDisk: true })
          break
      }
      // refresh book after deletion
      book = await getBook(bookUuid, request.auth.user.id)
      if (!book) {
        return Response.json(
          { message: `Book disappeared after deletion` },
          { status: 500 },
        )
      }
    }

    if (type === "ebook" || type === "readaloud") {
      if (ext !== ".epub") {
        return Response.json(
          { message: `Invalid file type for ${type}: expected .epub` },
          { status: 400 },
        )
      }

      using epub = await Epub.from(filepath)
      const manifest = await epub.getManifest()
      const isAligned = Object.values(manifest).some(
        (item) => item.mediaOverlay,
      )

      // determine if the file matches the requested type
      if (type === "readaloud" && !isAligned) {
        return Response.json(
          {
            message:
              "The EPUB file does not contain audio overlays (not a readaloud)",
          },
          { status: 400 },
        )
      }

      // for epubs, we just update the database record to point to the new path
      book = await updateBook(book.uuid, null, {
        ...(type === "ebook" && { ebook: { filepath } }),
        ...(type === "readaloud" && {
          readaloud: {
            filepath,
            status: "ALIGNED",
            currentStage: "SPLIT_TRACKS",
          },
        }),
      })

      const epubCover = await getEpubCover(book)
      if (epubCover) {
        await writeExtractedEbookCover(book, epubCover.filename, epubCover.data)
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
    } else {
      // type === "audiobook"
      if (!isAudioFile(filename) && !isZipArchive(filename)) {
        return Response.json(
          {
            message: `Invalid file type for audiobook: expected audio file or zip archive`,
          },
          { status: 400 },
        )
      }

      using audiobook = await Audiobook.from(filepath)
      book = await handleAudiobookExistingBook(
        book,
        filename,
        filepath,
        audiobook,
      )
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

    return Response.json(book)
  } catch (e) {
    logger.error(`Failed to import ${type} for book ${bookId}`)
    logger.error(e)
    return Response.json(
      {
        message: `Failed to import file: ${e instanceof Error ? e.message : "Unknown error"}`,
      },
      { status: 500 },
    )
  }
})

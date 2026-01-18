import { stat } from "fs/promises"
import { dirname, extname } from "path"

import { Audiobook, AudiobookInputs } from "@storyteller-platform/audiobook"
import { Epub } from "@storyteller-platform/epub"

import { type FileType } from "@/app/api/v2/books/[bookId]/upload/[type]/[[...path]]/route"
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
import {
  getMetadataFromAudiobook,
  getMetadataFromEpub,
  keepMissingMetadata,
  keepMissingRelations,
} from "@/assets/metadata"
import { isAudioFile, isZipArchive } from "@/audio"
import { withHasPermission } from "@/auth/auth"
import { getBook, getBookUuid, updateBook } from "@/database/books"
import { logger } from "@/logging"

type Params = Promise<{
  bookId: string
  type: FileType
}>

export type ImportBody = {
  path: string
  deleteOldFile?: boolean
  replaceMetadata?: boolean
}

/**
 * @summary Import a file from the server filesystem for an existing book
 * @desc Associates a file path on the server with this book.
 */
export const PUT = withHasPermission<Params>("bookUpdate")(async (
  request,
  context,
) => {
  const { bookId, type } = await context.params

  // #region agent log
  fetch("http://127.0.0.1:7242/ingest/4066c8d9-991d-45a8-af63-1f23b9957478", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      location: "import/route.ts:PUT:entry",
      message: "import PUT called",
      data: { bookId, type },
      timestamp: Date.now(),
      sessionId: "debug-session",
      hypothesisId: "import",
    }),
  }).catch(() => {})
  // #endregion

  const bookUuid = await getBookUuid(bookId)
  let book = await getBook(bookUuid, request.auth.user.id)

  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const body = (await request.json()) as {
    paths: string[]
    deleteOldFile?: boolean
    replaceMetadata?: boolean
  }

  const {
    paths: filepaths,
    deleteOldFile = false,
    replaceMetadata = false,
  } = body

  if (["ebook", "readaloud"].includes(type) && filepaths.length !== 1) {
    return Response.json(
      { message: `Expected 1 path for ${type}` },
      { status: 400 },
    )
  }

  if (!["ebook", "audiobook", "readaloud"].includes(type)) {
    return Response.json(
      {
        message: "Missing or invalid field: type (ebook, audiobook, readaloud)",
      },
      { status: 400 },
    )
  }

  if (!filepaths.length) {
    return Response.json(
      { message: "Missing required field: path" },
      { status: 400 },
    )
  }

  // verify the file exists
  const errors: string[] = []
  try {
    await Promise.all(
      filepaths.map(async (filepath) => {
        if (errors.length) return
        try {
          await stat(filepath)
        } catch (e) {
          logger.error({ msg: "File not found", err: e })
          errors.push(`File not found: ${filepath}`)
        }
      }),
    )
  } catch (e) {
    logger.error({ msg: "Failed to import files", error: e })
    return Response.json(
      { message: `Failed to import ${type} for book ${bookId}`, errors },
      { status: 500 },
    )
  }

  if (errors.length) {
    return Response.json(
      { message: `Failed to import ${type} for book ${bookId}`, errors },
      { status: 400 },
    )
  }

  try {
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
      const filepath = filepaths[0]!
      const ext = extname(filepath).toLowerCase()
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

      // handle metadata update if requested
      if (replaceMetadata) {
        const { update: epubUpdate, relations: epubRelations } =
          await getMetadataFromEpub(epub)
        const update = keepMissingMetadata(book, epubUpdate)
        const relations = keepMissingRelations(book, epubRelations)
        book = await updateBook(
          book.uuid,
          { ...update, ...(epubUpdate?.title && { title: epubUpdate.title }) },
          relations,
        )
      }

      // update the database record to point to the new path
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
      // check that they're all from the same directory
      const directory = dirname(filepaths[0]!)

      const errors: string[] = []

      for (const filepath of filepaths) {
        if (dirname(filepath) !== directory) {
          errors.push(`File not from the same directory: ${filepath}`)
        }
        if (!isAudioFile(filepath) && !isZipArchive(filepath)) {
          errors.push(
            `Invalid file type for audiobook: expected audio file or zip archive: ${filepath}`,
          )
        }
      }

      if (errors.length) {
        return Response.json(
          { message: `Failed to import ${type} for book ${bookId}`, errors },
          { status: 400 },
        )
      }

      using audiobook = await Audiobook.from(...(filepaths as AudiobookInputs))

      // for imports, we keep the file in place and just update the database
      // to point to the existing filepath (unlike uploads which move files)
      if (replaceMetadata) {
        const { update: audiobookUpdate, relations: audiobookRelations } =
          await getMetadataFromAudiobook(audiobook)
        const update = keepMissingMetadata(book, audiobookUpdate)
        const relations = keepMissingRelations(book, audiobookRelations)
        book = await updateBook(book.uuid, update, {
          ...relations,
          audiobook: { filepath: directory },
        })
      } else {
        book = await updateBook(book.uuid, null, {
          audiobook: { filepath: directory },
        })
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

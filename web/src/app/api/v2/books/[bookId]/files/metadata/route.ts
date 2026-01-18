import { readdir } from "fs/promises"
import { join } from "path"

import {
  Audiobook,
  type AudiobookInputs,
} from "@storyteller-platform/audiobook"
import { Epub } from "@storyteller-platform/epub"

import {
  getMetadataFromAudiobook,
  getMetadataFromEpub,
} from "@/assets/metadata"
import { isAudioFile } from "@/audio"
import { withHasPermission } from "@/auth/auth"
import {
  type BookRelationsUpdate,
  type BookUpdate,
  getBook,
  getBookUuid,
} from "@/database/books"

type Params = Promise<{
  bookId: string
}>

export type ExtractedMetadata = {
  update: BookUpdate | null
  relations: BookRelationsUpdate
}

export type BookFilesMetadataResponse = {
  ebook: ExtractedMetadata | null
  audiobook: ExtractedMetadata | null
  readaloud: ExtractedMetadata | null
}

async function extractEpubMetadata(
  filepath: string | null | undefined,
): Promise<ExtractedMetadata | null> {
  if (!filepath) return null
  try {
    using epub = await Epub.from(filepath)
    return await getMetadataFromEpub(epub)
  } catch {
    return null
  }
}

async function extractAudiobookMetadata(
  filepath: string | null | undefined,
): Promise<ExtractedMetadata | null> {
  if (!filepath) return null

  try {
    const entries = await readdir(filepath)
    using audiobook = await Audiobook.from(
      ...(entries
        .filter((entry) => isAudioFile(entry))
        .map((relativePath) =>
          join(filepath, relativePath),
        ) as AudiobookInputs),
    )
    const metadata = await getMetadataFromAudiobook(audiobook)
    audiobook.discardAndClose()
    return metadata
  } catch {
    return null
  }
}

/**
 * @summary Extract metadata from book files
 * @desc Returns extracted metadata from the book's associated files (ebook,
 *       audiobook, readaloud). Useful for showing a merge UI after uploading
 *       a new file.
 */
export const GET = withHasPermission<Params>("bookRead")(async (
  request,
  context,
) => {
  const { bookId } = await context.params
  const bookUuid = await getBookUuid(bookId)
  const book = await getBook(bookUuid, request.auth.user.id)

  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const [ebookMetadata, audiobookMetadata, readaloudMetadata] =
    await Promise.all([
      extractEpubMetadata(book.ebook?.filepath),
      extractAudiobookMetadata(book.audiobook?.filepath),
      extractEpubMetadata(book.readaloud?.filepath),
    ])

  const response: BookFilesMetadataResponse = {
    ebook: ebookMetadata,
    audiobook: audiobookMetadata,
    readaloud: readaloudMetadata,
  }

  return Response.json(response)
})

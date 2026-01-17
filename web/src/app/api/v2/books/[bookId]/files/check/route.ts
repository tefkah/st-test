import { stat } from "node:fs/promises"

import { withHasPermission } from "@/auth/auth"
import { getBook, getBookUuid } from "@/database/books"

type Params = Promise<{
  bookId: string
}>

export type BookFilesExistResponse = {
  ebook: boolean
  audiobook: boolean
  readaloud: boolean
}

async function fileExists(
  filepath: string | null | undefined,
): Promise<boolean> {
  if (!filepath) return false
  try {
    await stat(filepath)
    return true
  } catch {
    return false
  }
}

/**
 * @summary Check if book files exist on disk
 * @desc Returns a JSON object indicating which book file types actually exist
 *       on disk. Useful for async validation after loading book details.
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

  const [ebookExists, audiobookExists, readaloudExists] = await Promise.all([
    fileExists(book.ebook?.filepath),
    fileExists(book.audiobook?.filepath),
    fileExists(book.readaloud?.filepath),
  ])

  const response: BookFilesExistResponse = {
    ebook: ebookExists,
    audiobook: audiobookExists,
    readaloud: readaloudExists,
  }

  return Response.json(response)
})

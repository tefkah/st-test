"use server"

import { shouldDeleteFiles } from "@/assets/fs"
import { hasPermission, nextAuth } from "@/auth/auth"
import { getBooks } from "@/database/books"
import { type UUID } from "@/uuid"

/**
 * Returns the subset of paths that live outside ASSETS_DIR (reference
 * imports), i.e. the ones `deleteAssets` will leave on disk.
 */
export async function getPathsThatWontBeDeleted(uuids: UUID[]) {
  const session = await nextAuth.auth()
  if (!session?.user || !hasPermission("bookDelete", session.user)) {
    throw new Error("Forbidden")
  }

  const books = await getBooks(uuids, session.user.id)

  const notDeleted = await Promise.all(
    books.map(async (book) => ({
      paths: await shouldDeleteFiles(book),
      book: { uuid: book.uuid, title: book.title },
    })),
  )

  return notDeleted
}

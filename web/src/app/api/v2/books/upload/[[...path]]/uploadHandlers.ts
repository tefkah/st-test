import { mkdir } from "node:fs/promises"
import { basename, dirname, extname } from "node:path"

import { type Audiobook } from "@storyteller-platform/audiobook"
import { type Epub } from "@storyteller-platform/epub"

import { move, persistAudio, persistEpub } from "@/assets/fs"
import {
  getMetadataFromAudiobook,
  getMetadataFromEpub,
  keepMissingMetadata,
  keepMissingRelations,
} from "@/assets/metadata"
import {
  getInternalAudioDirectory,
  getInternalOriginalAudioFilepath,
} from "@/assets/paths"
import {
  type BookWithRelations,
  createBookFromAudiobook,
  createBookFromEpub,
  updateBook,
} from "@/database/books"
import { type UUID } from "@/uuid"

export async function handleEpubNewBook(
  bookUuid: UUID,
  filename: string,
  uploadPath: string,
  epub: Epub,
  collectionUuid: UUID | undefined,
  isAligned: boolean,
) {
  const book = await createBookFromEpub(
    epub,
    { uuid: bookUuid, title: basename(filename, ".epub") },
    {
      ...(collectionUuid && { collections: [collectionUuid] }),
    },
  )

  return await persistEpub(book, uploadPath, isAligned)
}

export async function handleEpubExistingBook(
  book: BookWithRelations,
  uploadPath: string,
  epub: Epub,
  isAligned: boolean,
) {
  const { update: epubUpdate, relations: epubRelations } =
    await getMetadataFromEpub(epub)

  const update = keepMissingMetadata(book, epubUpdate)
  const relations = keepMissingRelations(book, epubRelations)

  const updated = await updateBook(
    book.uuid,
    { ...update, ...(epubUpdate?.title && { title: epubUpdate.title }) },
    relations,
  )

  const persisted = await persistEpub(updated, uploadPath, isAligned)

  // only move audio directory if the book has an audiobook and the
  // directory actually changed (this can happen when audio was uploaded
  // first with a different title/suffix than the epub)
  if (!book.audiobook) {
    return persisted
  }

  const oldAudioDir = getInternalAudioDirectory(book)
  const newAudioDir = getInternalAudioDirectory(persisted)

  if (oldAudioDir === newAudioDir) {
    return persisted
  }

  await move(oldAudioDir, newAudioDir)

  return await updateBook(persisted.uuid, null, {
    audiobook: { filepath: newAudioDir },
  })
}

export async function handleEpubExistingBookNoMetadata(
  book: BookWithRelations,
  uploadPath: string,
  isAligned: boolean,
): Promise<BookWithRelations> {
  const persisted = await persistEpub(book, uploadPath, isAligned)

  // only move audio directory if the book has an audiobook and the
  // directory actually changed
  if (!book.audiobook) {
    return persisted
  }

  const oldAudioDir = getInternalAudioDirectory(book)
  const newAudioDir = getInternalAudioDirectory(persisted)

  if (oldAudioDir === newAudioDir) {
    return persisted
  }

  await move(oldAudioDir, newAudioDir)

  return await updateBook(persisted.uuid, null, {
    audiobook: { filepath: newAudioDir },
  })
}

export async function handleAudiobookNewBook(
  bookUuid: UUID,
  relativePath: string,
  uploadPath: string,
  audiobook: Audiobook,
  collectionUuid: UUID | undefined,
) {
  const book = await createBookFromAudiobook(
    audiobook,
    {
      uuid: bookUuid,
      title: basename(relativePath, extname(relativePath)),
    },
    {
      ...(collectionUuid && { collections: [collectionUuid] }),
    },
  )

  return await persistAudio(book, uploadPath, relativePath)
}

export async function handleAudiobookExistingBook(
  book: BookWithRelations,
  relativePath: string,
  uploadPath: string,
  audiobook: Audiobook,
) {
  const filepath = getInternalOriginalAudioFilepath(book, relativePath)

  await mkdir(dirname(filepath), { recursive: true })

  let updated: BookWithRelations | null = null
  if (!book.audiobook) {
    const { update: audiobookUpdate, relations: audiobookRelations } =
      await getMetadataFromAudiobook(audiobook)

    const update = keepMissingMetadata(book, audiobookUpdate)
    const relations = keepMissingRelations(book, audiobookRelations)

    updated = await updateBook(book.uuid, update, {
      ...relations,
      audiobook: {
        filepath: getInternalOriginalAudioFilepath(book),
      },
    })
  }

  await move(uploadPath, filepath)

  return updated ?? book
}

export async function handleAudiobookExistingBookNoMetadata(
  book: BookWithRelations,
  relativePath: string,
  uploadPath: string,
): Promise<BookWithRelations> {
  const filepath = getInternalOriginalAudioFilepath(book, relativePath)

  await mkdir(dirname(filepath), { recursive: true })

  let updated: BookWithRelations | null = null
  if (!book.audiobook) {
    updated = await updateBook(book.uuid, null, {
      audiobook: {
        filepath: getInternalOriginalAudioFilepath(book),
      },
    })
  }

  await move(uploadPath, filepath)

  return updated ?? book
}

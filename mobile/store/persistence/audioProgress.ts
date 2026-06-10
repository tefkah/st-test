import { getBook } from "@/database/books"
import { getBookPosition, updateBookPosition } from "@/database/positions"
import { logger } from "@/logger"
import { buildAudiobookLocatorFromReadingOrder } from "@/modules/readium"
import { type UUID } from "@/uuid"

export type AudioProgress = {
  bookUuid: UUID
  relativeUri?: string
  position: number
  timestamp: number
  format: "audiobook" | "readaloud"
  locator?: unknown
}

function parseLocator(locator: unknown): unknown {
  if (typeof locator !== "string") return locator
  return JSON.parse(locator)
}

async function hasNewerPosition(
  bookUuid: UUID,
  timestamp: number,
): Promise<boolean> {
  const currentPosition = await getBookPosition(bookUuid)
  return currentPosition?.timestamp !== undefined && currentPosition.timestamp > timestamp
}

export async function persistAudioProgress({
  bookUuid,
  relativeUri,
  position,
  timestamp,
  format,
  locator: readaloudLocator,
}: AudioProgress): Promise<boolean> {
  if (format === "readaloud") {
    if (!readaloudLocator) return false
    if (await hasNewerPosition(bookUuid, timestamp)) return false
    await updateBookPosition(bookUuid, {
      locator: JSON.stringify(parseLocator(readaloudLocator)),
      timestamp,
    })
    logger.debug(`persistAudioProgress: wrote readaloud locator for ${bookUuid}`)
    return true
  }

  const audiobookRelativeUri = relativeUri
  if (!audiobookRelativeUri) {
    logger.debug(`persistAudioProgress: no relativeUri for audiobook ${bookUuid}`)
    return false
  }

  const book = await getBook(bookUuid)
  if (!book) {
    logger.debug(`persistAudioProgress: no book for ${bookUuid}`)
    return false
  }

  const readingOrder = book.audiobook?.manifest?.readingOrder
  if (!readingOrder) {
    logger.debug(`persistAudioProgress: no audiobook manifest for ${bookUuid}`)
    return false
  }

  const locator = buildAudiobookLocatorFromReadingOrder(
    readingOrder,
    audiobookRelativeUri,
    position,
  )
  if (!locator) {
    logger.debug(
      `persistAudioProgress: ${relativeUri} not in reading order for ${bookUuid}`,
    )
    return false
  }

  if (await hasNewerPosition(bookUuid, timestamp)) return false

  await updateBookPosition(bookUuid, {
    locator: JSON.stringify(locator),
    timestamp,
  })
  logger.debug(
    `persistAudioProgress: wrote ${relativeUri}@${position}s for ${bookUuid}`,
  )
  return true
}

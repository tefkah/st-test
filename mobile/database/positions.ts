import { type Insertable, type Updateable } from "kysely"

import { type UUID } from "@/uuid"

import { db } from "./db"
import { type DB } from "./schema"

export type NewPosition = Omit<Insertable<DB["position"]>, "locator"> & {
  locator: string
}
export type PositionUpdate = Omit<Updateable<DB["position"]>, "locator"> & {
  locator: string
}

export async function updateBookPosition(
  bookUuid: UUID,
  update: PositionUpdate,
) {
  return await db
    .updateTable("position")
    .set({
      ...(update as unknown as Insertable<DB["position"]>),
      dirty: "true",
    })
    .where("bookUuid", "=", bookUuid)
    .execute()
}

export async function getBookPosition(bookUuid: UUID) {
  return await db
    .selectFrom("position")
    .selectAll()
    .where("bookUuid", "=", bookUuid)
    .executeTakeFirst()
}

export async function getPositions() {
  return await db.selectFrom("position").selectAll().execute()
}

const getDownloadedPostionBaseQuery = () => {
  return db
    .selectFrom("position")
    .selectAll("position")
    .innerJoin("book", "book.uuid", "position.bookUuid")
    .select(["book.serverUuid"])
    .leftJoin("ebook", "book.uuid", "ebook.bookUuid")
    .leftJoin("audiobook", "book.uuid", "audiobook.bookUuid")
    .leftJoin("readaloud", "book.uuid", "readaloud.bookUuid")
    .where("book.serverUuid", "is not", null)
    .where((eb) =>
      eb.or([
        eb("ebook.downloadStatus", "=", "DOWNLOADED"),
        eb("audiobook.downloadStatus", "=", "DOWNLOADED"),
        eb("readaloud.downloadStatus", "=", "DOWNLOADED"),
      ]),
    )
}

export async function getDirtyDownloadedPositions() {
  return await getDownloadedPostionBaseQuery()
    .where("position.dirty", "=", "true")
    .execute()
}

export async function getDownloadedPositionForBook(bookUuid: UUID) {
  return await getDownloadedPostionBaseQuery()
    .where("position.bookUuid", "=", bookUuid)
    .executeTakeFirst()
}

export async function getAllDownloadedPositions() {
  return await getDownloadedPostionBaseQuery().execute()
}

export async function setPositionClean(bookUuid: UUID) {
  await db
    .updateTable("position")
    .set({ dirty: "false" })
    .where("bookUuid", "=", bookUuid)
    .execute()
}

export async function acceptServerPosition(
  bookUuid: UUID,
  locator: string,
  timestamp: number,
) {
  await db
    .updateTable("position")
    .set({
      locator: locator as unknown as Insertable<DB["position"]>["locator"],
      timestamp,
      dirty: "false",
    })
    .where("bookUuid", "=", bookUuid)
    .execute()
}

export async function confirmLocalPosition(bookUuid: UUID) {
  await db
    .updateTable("position")
    .set({
      dirty: "true",
      timestamp: Date.now(),
    })
    .where("bookUuid", "=", bookUuid)
    .execute()
}

import { type ProseMirrorJsonNode } from "@handlewithcare/prosemirror-json"
import { type Insertable } from "kysely"
import { jsonObjectFrom } from "kysely/helpers/sqlite"

import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { db } from "./db"
import { type DB } from "./schema"

export type NewNote = Insertable<DB["note"]>

export async function getBookNotes(bookUuid: UUID) {
  return await db
    .selectFrom("note")
    .selectAll("note")
    .select((eb) => [
      jsonObjectFrom(
        eb
          .selectFrom("highlight")
          .select(["highlight.uuid", "highlight.locator", "highlight.color"])
          .whereRef("note.highlightUuid", "=", "highlight.uuid"),
      ).as("highlight"),
    ])
    .where("bookUuid", "=", bookUuid)
    .execute()
}

export async function getNote(uuid: UUID) {
  return await db
    .selectFrom("note")
    .selectAll("note")
    .select((eb) => [
      jsonObjectFrom(
        eb
          .selectFrom("highlight")
          .select(["highlight.uuid", "highlight.locator", "highlight.color"])
          .whereRef("note.highlightUuid", "=", "highlight.uuid"),
      ).as("highlight"),
    ])
    .where("uuid", "=", uuid)
    .executeTakeFirstOrThrow()
}

export async function getHighlightNote(highlightUuid: UUID) {
  return (
    (await db
      .selectFrom("note")
      .selectAll("note")
      .select((eb) => [
        jsonObjectFrom(
          eb
            .selectFrom("highlight")
            .select(["highlight.uuid", "highlight.locator", "highlight.color"])
            .whereRef("note.highlightUuid", "=", "highlight.uuid"),
        ).as("highlight"),
      ])
      .where("highlightUuid", "=", highlightUuid)
      .executeTakeFirst()) ?? null
  )
}

export type Note = Awaited<ReturnType<typeof getNote>>

export async function updateNoteContent(
  uuid: UUID,
  content: ProseMirrorJsonNode,
) {
  await db
    .updateTable("note")
    .set({ content: JSON.stringify(content) as unknown as ProseMirrorJsonNode })
    .where("uuid", "=", uuid)
    .execute()
}

async function createNote(note: NewNote) {
  await db
    .insertInto("note")
    .values({
      ...note,
      ...(note.locator && {
        locator: JSON.stringify(note.locator) as unknown as ReadiumLocator,
      }),
      content: JSON.stringify(note.content) as unknown as ProseMirrorJsonNode,
    })
    .execute()
}

export async function createNoteFromHighlight(
  note: Omit<NewNote, "highlightUuid" | "locator"> & { highlightUuid: UUID },
) {
  await createNote(note)
}

export async function createNoteFromLocator(
  note: Omit<NewNote, "highlightUuid" | "locator"> & {
    locator: ReadiumLocator
  },
) {
  await createNote(note)
}

export async function createDetachedNote(
  note: Omit<NewNote, "highlightUuid" | "locator">,
) {
  await createNote(note)
}

export async function deleteNote(uuid: UUID) {
  await db.deleteFrom("note").where("uuid", "=", uuid).execute()
}

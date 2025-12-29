import { type Kysely, sql } from "kysely"

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("note")
    .addColumn("uuid", "text", (col) => col.primaryKey().notNull())
    .addColumn("uuid", "text", (col) =>
      col.notNull().references("book.uuid").onDelete("cascade"),
    )
    .addColumn("highlightUuid", "text", (col) =>
      col.references("highlight.uuid").defaultTo(null),
    )
    .addColumn("locator", "text", (col) => col.defaultTo(null))
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("createdAt", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("updatedAt", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addCheckConstraint(
      "check_one_of_highlight_locator",
      sql`((highlight_uuid IS null) != (locator IS null)) OR (highlight_uuid IS null AND locator IS null)`,
    )
    .execute()

  await sql`CREATE TRIGGER position_trigger AFTER
UPDATE ON position FOR EACH ROW BEGIN
UPDATE position
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;
END;
`.execute(db)

  await db.schema
    .createIndex("indexNoteBookUuid")
    .on("note")
    .columns(["bookUuid"])
    .execute()

  await db.schema
    .createIndex("indexNoteHighlightUuid")
    .on("note")
    .columns(["highlightUuid"])
    .execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("indexNoteBookUuid").ifExists().execute()
  await db.schema.dropIndex("indexNoteHighlightUuid").ifExists().execute()

  await db.schema.dropTable("note").ifExists().execute()
}

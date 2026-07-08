import { type Kysely } from "kysely"

// Generated from the Drizzle migration "20260708191242_bool" by `yarn db:generate`.
// Prefer editing src/database/drizzle/schema.ts and regenerating over editing
// this file by hand. But I can't stop you, I'm just a comment.

export async function up(_db: Kysely<unknown>): Promise<void> {
  // this migration is just here to document what drizzle wanted to change
  // we need that snapshot there for the future
  // await sql`PRAGMA foreign_keys = OFF`.execute(db)
  // await db.transaction().execute(() => {
  // handled in migration 93
  /*
    await sql`
CREATE TABLE "__new_import_rule_to_collection" (
	"import_rule_uuid" text NOT NULL,
	"collection_uuid" text NOT NULL,
	CONSTRAINT "import_rule_to_collection_pk" PRIMARY KEY("import_rule_uuid", "collection_uuid"),
	CONSTRAINT "fk_import_rule_to_collection_import_rule_uuid_import_rule_uuid_fk" FOREIGN KEY ("import_rule_uuid") REFERENCES "import_rule"("uuid") ON DELETE CASCADE,
	CONSTRAINT "fk_import_rule_to_collection_collection_uuid_collection_uuid_fk" FOREIGN KEY ("collection_uuid") REFERENCES "collection"("uuid") ON DELETE CASCADE
)
`.execute(tx)

    await sql`INSERT INTO "__new_import_rule_to_collection"("import_rule_uuid", "collection_uuid") SELECT "import_rule_uuid", "collection_uuid" FROM "import_rule_to_collection"`.execute(
      tx,
    )

    await sql`DROP TABLE "import_rule_to_collection"`.execute(tx)

    await sql`ALTER TABLE "__new_import_rule_to_collection" RENAME TO "import_rule_to_collection"`.execute(
      tx,
    )*/
  // drizzle wants to recreate the user_permissions table bc
  // we changed it from numeric to boolean. i will not let it
  /*
    await sql`CREATE TABLE "__new_user_permission" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"id" integer,
	"book_create" integer DEFAULT false NOT NULL,
	"book_read" integer DEFAULT false NOT NULL,
	"book_process" integer DEFAULT false NOT NULL,
	"book_download" integer DEFAULT false NOT NULL,
	"book_list" integer DEFAULT false NOT NULL,
	"user_create" integer DEFAULT false NOT NULL,
	"user_list" integer DEFAULT false NOT NULL,
	"user_read" integer DEFAULT false NOT NULL,
	"user_delete" integer DEFAULT false NOT NULL,
	"settings_update" integer DEFAULT false NOT NULL,
	"book_delete" integer DEFAULT false NOT NULL,
	"book_update" integer DEFAULT false NOT NULL,
	"invite_list" integer DEFAULT false NOT NULL,
	"invite_delete" integer DEFAULT false NOT NULL,
	"user_update" integer DEFAULT false NOT NULL,
	"collection_create" integer DEFAULT false NOT NULL,
	"user_password_reset" integer DEFAULT false NOT NULL,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL
)`.execute(tx)
    await sql`INSERT INTO "__new_user_permission"("uuid", "id", "book_create", "book_read", "book_process", "book_download", "book_list", "user_create", "user_list", "user_read", "user_delete", "settings_update", "book_delete", "book_update", "invite_list", "invite_delete", "user_update", "created_at", "updated_at", "collection_create", "user_password_reset") SELECT "uuid", "id", "book_create", "book_read", "book_process", "book_download", "book_list", "user_create", "user_list", "user_read", "user_delete", "settings_update", "book_delete", "book_update", "invite_list", "invite_delete", "user_update", "created_at", "updated_at", "collection_create", "user_password_reset" FROM "user_permission"`.execute(
      tx,
    )
    await sql`DROP TABLE "user_permission"`.execute(tx)
    await sql`ALTER TABLE "__new_user_permission" RENAME TO "user_permission"`.execute(
      tx,
    )
    await sql`DROP TRIGGER IF EXISTS "user_permission_update_trigger"`.execute(
      tx,
    )
    await sql`CREATE TRIGGER "user_permission_update_trigger" AFTER UPDATE ON "user_permission" FOR EACH ROW BEGIN UPDATE "user_permission" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )*/
  // drizzle wants to recreate the status table bc we changed it from numeric to boolean. i will not let it
  /* await sql`CREATE TABLE "__new_status" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"name" text NOT NULL,
	"is_default" integer DEFAULT false NOT NULL,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL
)`.execute(tx)
    await sql`INSERT INTO "__new_status"("uuid", "name", "is_default", "created_at", "updated_at") SELECT "uuid", "name", "is_default", "created_at", "updated_at" FROM "status"`.execute(
      tx,
    )
    await sql`DROP TABLE "status"`.execute(tx)
    await sql`ALTER TABLE "__new_status" RENAME TO "status"`.execute(tx)
    await sql`DROP TRIGGER IF EXISTS "status_update_trigger"`.execute(tx)
    await sql`CREATE TRIGGER "status_update_trigger" AFTER UPDATE ON "status" FOR EACH ROW BEGIN UPDATE "status" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )*/
  // drizzle want to recreate the collection table bc we changed
  // public from numeric to boolean. i will not let it
  /*
    await sql`CREATE TABLE "__new_collection" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"name" text NOT NULL CONSTRAINT "collection_name_unique" UNIQUE,
	"public" integer DEFAULT false NOT NULL,
	"description" text,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL
)`.execute(tx)

    await sql`INSERT INTO "__new_collection"("uuid", "name", "public", "description", "created_at", "updated_at") SELECT "uuid", "name", "public", "description", "created_at", "updated_at" FROM "collection"`.execute(
      tx,
    )

    await sql`DROP TABLE "collection"`.execute(tx)

    await sql`ALTER TABLE "__new_collection" RENAME TO "collection"`.execute(tx)

    await sql`DROP TRIGGER IF EXISTS "collection_update_trigger"`.execute(tx)

    await sql`CREATE TRIGGER "collection_update_trigger" AFTER UPDATE ON "collection" FOR EACH ROW BEGIN UPDATE "collection" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )
    */
  // drizzle want to recreate the book_to_series table bc we changed
  // featured from numeric to boolean. i will not let it
  /*
    await sql`CREATE TABLE "__new_book_to_series" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"series_uuid" text NOT NULL,
	"book_uuid" text NOT NULL,
	"position" real,
	"featured" integer DEFAULT true NOT NULL,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "fk_book_to_series_series_uuid_series_uuid_fk" FOREIGN KEY ("series_uuid") REFERENCES "series"("uuid") ON DELETE CASCADE,
	CONSTRAINT "fk_book_to_series_book_uuid_book_uuid_fk" FOREIGN KEY ("book_uuid") REFERENCES "book"("uuid") ON DELETE CASCADE
)`.execute(tx)

    await sql`INSERT INTO "__new_book_to_series"("uuid", "series_uuid", "book_uuid", "position", "featured", "created_at", "updated_at") SELECT "uuid", "series_uuid", "book_uuid", "position", "featured", "created_at", "updated_at" FROM "book_to_series"`.execute(
      tx,
    )

    await sql`DROP TABLE "book_to_series"`.execute(tx)

    await sql`ALTER TABLE "__new_book_to_series" RENAME TO "book_to_series"`.execute(
      tx,
    )

    await sql`DROP TRIGGER IF EXISTS "book_to_series_update_trigger"`.execute(
      tx,
    )

    await sql`CREATE TRIGGER "book_to_series_update_trigger" AFTER UPDATE ON "book_to_series" FOR EACH ROW BEGIN UPDATE "book_to_series" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )
    */
  // drizzle want to recreate the ebook table bc we changed
  // missing from numeric to boolean. i will not let it
  /*
    await sql`CREATE TABLE "__new_ebook" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"book_uuid" text NOT NULL,
	"filepath" text NOT NULL,
	"missing" integer DEFAULT false NOT NULL,
	"manifest" jsonb,
	"page_count" integer,
	"is_epub2" integer DEFAULT false NOT NULL,
	"file_size" integer,
	"fingerprint" text,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "fk_ebook_book_uuid_book_uuid_fk" FOREIGN KEY ("book_uuid") REFERENCES "book"("uuid") ON DELETE CASCADE
)`.execute(tx)

    await sql`INSERT INTO "__new_ebook"("uuid", "book_uuid", "filepath", "created_at", "updated_at", "missing", "manifest", "page_count", "is_epub2", "file_size", "fingerprint") SELECT "uuid", "book_uuid", "filepath", "created_at", "updated_at", "missing", "manifest", "page_count", "is_epub2", "file_size", "fingerprint" FROM "ebook"`.execute(
      tx,
    )

    await sql`DROP TABLE "ebook"`.execute(tx)

    await sql`ALTER TABLE "__new_ebook" RENAME TO "ebook"`.execute(tx)

    await sql`DROP TRIGGER IF EXISTS "ebook_update_trigger"`.execute(tx)

    await sql`CREATE TRIGGER "ebook_update_trigger" AFTER UPDATE ON "ebook" FOR EACH ROW BEGIN UPDATE "ebook" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )
    */
  // drizzle want to recreate the audiobook table bc we changed
  // missing from numeric to boolean. i will not let it
  /*
    await sql`CREATE TABLE "__new_audiobook" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"book_uuid" text NOT NULL,
	"filepath" text NOT NULL,
	"missing" integer DEFAULT false NOT NULL,
	"manifest" jsonb,
	"duration" real,
	"file_size" integer,
	"fingerprint" text,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "fk_audiobook_book_uuid_book_uuid_fk" FOREIGN KEY ("book_uuid") REFERENCES "book"("uuid") ON DELETE CASCADE
)`.execute(tx)

    await sql`INSERT INTO "__new_audiobook"("uuid", "book_uuid", "filepath", "created_at", "updated_at", "missing", "manifest", "duration", "file_size", "fingerprint") SELECT "uuid", "book_uuid", "filepath", "created_at", "updated_at", "missing", "manifest", "duration", "file_size", "fingerprint" FROM "audiobook"`.execute(
      tx,
    )

    await sql`DROP TABLE "audiobook"`.execute(tx)

    await sql`ALTER TABLE "__new_audiobook" RENAME TO "audiobook"`.execute(tx)

    await sql`DROP TRIGGER IF EXISTS "audiobook_update_trigger"`.execute(tx)

    await sql`CREATE TRIGGER "audiobook_update_trigger" AFTER UPDATE ON "audiobook" FOR EACH ROW BEGIN UPDATE "audiobook" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )
    */
  // drizzle want to recreate the readaloud table bc we changed
  // missing from numeric to boolean. i will not let it
  /*
    await sql`CREATE TABLE "__new_readaloud" (
	"uuid" text PRIMARY KEY DEFAULT uuid (),
	"book_uuid" text NOT NULL,
	"filepath" text,
	"status" text DEFAULT 'CREATED' NOT NULL,
	"missing" integer DEFAULT false NOT NULL,
	"current_stage" text,
	"stage_progress" integer DEFAULT 0 NOT NULL,
	"queue_position" integer,
	"restart_pending" integer,
	"manifest" jsonb,
	"page_count" integer,
	"is_epub2" integer DEFAULT false NOT NULL,
	"duration" real,
	"file_size" integer,
	"fingerprint" text,
	"created_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "fk_readaloud_book_uuid_book_uuid_fk" FOREIGN KEY ("book_uuid") REFERENCES "book"("uuid") ON DELETE CASCADE
)`.execute(tx)

    await sql`INSERT INTO "__new_readaloud"("uuid", "book_uuid", "filepath", "status", "created_at", "updated_at", "missing", "current_stage", "stage_progress", "queue_position", "restart_pending", "manifest", "page_count", "is_epub2", "duration", "file_size", "fingerprint") SELECT "uuid", "book_uuid", "filepath", "status", "created_at", "updated_at", "missing", "current_stage", "stage_progress", "queue_position", "restart_pending", "manifest", "page_count", "is_epub2", "duration", "file_size", "fingerprint" FROM "readaloud"`.execute(
      tx,
    )

    await sql`DROP TABLE "readaloud"`.execute(tx)

    await sql`ALTER TABLE "__new_readaloud" RENAME TO "readaloud"`.execute(tx)

    await sql`DROP TRIGGER IF EXISTS "readaloud_update_trigger"`.execute(tx)

    await sql`CREATE TRIGGER "readaloud_update_trigger" AFTER UPDATE ON "readaloud" FOR EACH ROW BEGIN UPDATE "readaloud" SET updated_at = CURRENT_TIMESTAMP WHERE uuid = OLD.uuid; END`.execute(
      tx,
    )
    */
  // drizzle want to recreate the indexes on the tables bc we changed
  // the columns from numeric to boolean. i will not let it
  /*
    await sql`CREATE INDEX "idx_book_to_series_series" ON "book_to_series" ("series_uuid")`.execute(
      tx,
    )

    await sql`CREATE INDEX "idx_book_to_series_book" ON "book_to_series" ("book_uuid")`.execute(
      tx,
    )

    await sql`CREATE INDEX "idx_ebook_book" ON "ebook" ("book_uuid")`.execute(
      tx,
    )

    await sql`CREATE INDEX "idx_audiobook_book" ON "audiobook" ("book_uuid")`.execute(
      tx,
    )

    await sql`CREATE INDEX "idx_readaloud_book" ON "readaloud" ("book_uuid")`.execute(
      tx,
    )
    */
  // })
  /* await sql`PRAGMA foreign_keys = ON`.execute(db)*/
}

export function down(): Promise<void> {
  // TODO: no automatic down for "20260708191242_bool"
  return Promise.reject(
    new Error(`No down migration for "20260708191242_bool"`),
  )
}

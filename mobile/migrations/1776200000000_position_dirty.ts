import { type Kysely, sql } from "kysely"

export async function up(db: Kysely<unknown>): Promise<void> {
  const tables = await db.introspection.getTables()
  const positionTable = tables.find((table) => table.name === "position")
  if (!positionTable) return

  const hasDirty = positionTable.columns.some((col) => col.name === "dirty")
  if (hasDirty) return

  await db.schema
    .alterTable("position")
    .addColumn("dirty", "text", (col) => col.defaultTo("true").notNull())
    .execute()

  // mark all existing positions as dirty so they sync on next cycle
  await sql`update "position" set "dirty" = 'true'`.execute(db)
}

export async function down(db: Kysely<unknown>): Promise<void> {
  const tables = await db.introspection.getTables()
  const positionTable = tables.find((table) => table.name === "position")
  if (!positionTable) return

  const hasDirty = positionTable.columns.some((col) => col.name === "dirty")
  if (!hasDirty) return

  await db.schema.alterTable("position").dropColumn("dirty").execute()
}

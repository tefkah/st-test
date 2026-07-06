import { Migrator, NO_MIGRATIONS } from "kysely"

import { logger } from "@/logging"

import { db } from "./connection"
import { runLegacy } from "./legacy/runLegacy"
import { migrations } from "./migrationRegistry"

async function runMigrator() {
  const migrator = new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(migrations) },
  })

  const { error, results } = await migrator.migrateToLatest()

  for (const result of results ?? []) {
    if (result.status === "Success") {
      logger.info(`Applied migration "${result.migrationName}"`)
    } else if (result.status === "Error") {
      logger.error(`Failed to apply migration "${result.migrationName}"`)
    }
  }

  if (!error) return

  // SQLite DDL is reported as non-transactional by Kysely, so a failed
  // migration can leave partial state behind. Roll back to the migration
  // before the failed one, then run the failed migration's own down() to
  // clean up whatever it managed to apply. Mirrors the mobile app.
  const failed = results?.find((result) => result.status === "Error")
  if (failed) {
    const allMigrations = await migrator.getMigrations()
    const failedIndex = allMigrations.findIndex(
      (migration) => migration.name === failed.migrationName,
    )
    const beforeFailed = allMigrations[failedIndex - 1]
    await migrator.migrateTo(beforeFailed?.name ?? NO_MIGRATIONS)

    await migrations[failed.migrationName]?.down?.(db)
  }

  logger.error(
    `Database migration failed: ${failed?.migrationName ?? "unknown"}`,
  )
  throw error instanceof Error
    ? error
    : new Error("Database migration failed", { cause: error })
}

export async function migrate() {
  await runLegacy()
  await runMigrator()
}

// Support running directly as a script, for dev/testing
if (process.argv[1] === import.meta.filename) {
  void migrate()
}

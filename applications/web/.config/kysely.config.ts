import { join } from "node:path"

import { defineConfig } from "kysely-ctl"

import { db } from "../src/database/connection"

// kysely-ctl is used for scaffolding (`kysely migrate make`) and for running
// migrations manually during development (`kysely migrate latest` / `down`).
// The app itself applies migrations at startup via the Kysely Migrator (see
// src/database/migrate.ts), sharing the same `kysely_migration` ledger.
export default defineConfig({
  kysely: db,
  migrations: {
    migrationFolder: join(
      import.meta.dirname,
      "..",
      "src",
      "database",
      "migrations",
    ),
  },
})

import { defineConfig } from "kysely-ctl"

import { db } from "../src/database/connection"
import { migrations } from "../src/database/migrationRegistry"

// Migrations are authored by Drizzle and converted to Kysely up/down TS files by
// `yarn db:generate` (scripts/db-generate.ts), which registers each one in
// migrationRegistry.ts. kysely-ctl is used to run them manually during dev
// (`kysely migrate latest` / `down`), reading the same static registry the app
// uses at startup (src/database/migrate.ts) rather than the folder directly --
// the converted migrations live in per-migration subfolders that the default
// folder provider does not read. `migrate make` is not used; `db:generate` is
// the only way to create migrations.
export default defineConfig({
  kysely: db,
  migrations: {
    provider: { getMigrations: () => Promise.resolve(migrations) },
  },
})

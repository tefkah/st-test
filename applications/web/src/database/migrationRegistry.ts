import { type Migration } from "kysely"

// Static registry of the timestamp-based migrations in ./migrations, scaffolded
// by `yarn db:kysely migrate make <name>`. The app bundles (Next standalone +
// esbuild), so migrations are imported statically here rather than read from
// disk at runtime; add each new migration's import + entry by hand (mirrors the
// mobile app's migrations.ts). `kysely-ctl` reads the ./migrations files
// directly, so this file lives outside that folder.
export const migrations: Record<string, Migration> = {}

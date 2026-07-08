import { defineConfig } from "drizzle-kit"

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/database/drizzle/schema.ts",
  out: "./src/database/migrations",
  dbCredentials: {
    url: `${process.env.STORYTELLER_DB_DIR || process.env.STORYTELLER_DATA_DIR}/${process.env.STORYTELLER_DB_FILENAME || "storyteller.db"}`,
  },
  verbose: true,
})

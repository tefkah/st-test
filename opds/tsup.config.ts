import { defaultOptions } from "@storyteller-platform/tsup"
import { defineConfig } from "tsup"

export default defineConfig({
  ...defaultOptions,
  tsconfig: "./tsconfig.json",
  clean: true,
  format: ["esm", "cjs"],
  noExternal: ["**/*.json"],
  entry: [
    "./**/*.ts",
    "./schemas/**/*.json",
    "!node_modules",
    "!./**/*.test.ts",
    "!./**/*.d.ts",
    "!tsup.config.ts",
    // codegen script and test fixture are not part of the shipped package
    "!./schemas/ajv/compile.ts",
    "!./test-catalog.json.ts",
    // bundle:false means imports aren't inlined, so the generated standalone
    // validator must be emitted as its own entry to reach dist.
    "./schemas/ajv/validate-esm.js",
  ],
})

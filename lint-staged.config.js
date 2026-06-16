/** @type {import('lint-staged').Config} */
const config = {
  "*.{js,jsx,ts,tsx}": ["yarn oxlint --fix --type-aware", "yarn oxfmt"],
  "*.{js,jsx,ts,tsx,json}": [() => "yarn check:types"],
  "*.{md,yaml,yml,json,sql}": "yarn oxfmt",
  "web/migrations/*.sql": ["./scripts/dump-schema.sh"],
  "epub/*": () => [
    "yarn workspace @storyteller-platform/epub readme",
    "git add epub/README.md",
  ],
  "web/src/env.ts": () => "tsx ./web/scripts/generate-env-docs.ts",
  "docs/docs/installation/self-hosting.md": () =>
    "tsx ./web/scripts/generate-env-docs.ts --check",
}

export default config

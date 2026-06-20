import { buildRootCatalog } from "@/opds/builders"
import { handleOpds, opdsOptions } from "@/opds/respond"

export const dynamic = "force-dynamic"

// back-compat entry point: the saved root URL `/opds` keeps working and serves
// the v1 catalog. its links point at `/opds/v1/...`, so clients migrate to the
// versioned tree as they follow them. (no `version` param here -> v1 default.)
export const GET = handleOpds(({ userId, version }) =>
  buildRootCatalog({ userId, version }),
)

export const OPTIONS = opdsOptions

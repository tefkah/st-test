import { buildSearchResults } from "@/opds/builders"
import { handleOpds, opdsOptions } from "@/opds/respond"

export const dynamic = "force-dynamic"

export const GET = handleOpds(({ userId, version, searchParams }) =>
  buildSearchResults({ userId, version }, searchParams.get("query")),
)

export const OPTIONS = opdsOptions

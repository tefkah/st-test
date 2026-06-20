import { buildAllBooks } from "@/opds/builders"
import { handleOpds, opdsOptions } from "@/opds/respond"

export const dynamic = "force-dynamic"

export const GET = handleOpds(({ userId, version, config, page, searchParams }) => {
  const format = searchParams.get("format") as
    | "ebook"
    | "audiobook"
    | "readaloud"
    | null

  return buildAllBooks({ userId, version }, format ?? undefined, {
    page,
    pageSize: config.pageSize,
  })
})

export const OPTIONS = opdsOptions

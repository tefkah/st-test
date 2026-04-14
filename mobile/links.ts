import { type ReadiumManifest } from "./modules/readium/src/Readium.types"

export function extractPath(href: string) {
  const url = new URL(href, "http://storyteller.local")
  return url.pathname
}

export function isSameChapter(href1: string, href2: string) {
  return extractPath(href1) === extractPath(href2)
}

function findInToc(
  href: string,
  toc: NonNullable<ReadiumManifest["toc"]>,
  comparator: (tocHref: string, targetHref: string) => boolean,
): string | null {
  for (const link of toc) {
    if (comparator(link.href, href)) {
      return link.title ?? null
    }

    if (link.children) {
      const childTitle = findInToc(href, link.children, comparator)
      if (childTitle) return childTitle
    }
  }

  return null
}

export function getHrefChapterTitle(
  href: string,
  toc: NonNullable<ReadiumManifest["toc"]>,
): string | null {
  // try exact href match first (including fragment)
  const exactMatch = findInToc(href, toc, (tocHref, target) => {
    const a = new URL(tocHref, "http://storyteller.local")
    const b = new URL(target, "http://storyteller.local")
    return a.pathname === b.pathname && a.hash === b.hash
  })

  if (exactMatch) return exactMatch

  // fall back to path-only match (ignoring fragment)
  return findInToc(href, toc, (tocHref, target) => {
    return extractPath(tocHref) === extractPath(target)
  })
}

// roughly the number of "positions" that fit in a
// standard paperback book page
export const PAPERBACK_PAGE_SCALE = 3

export function positionToPageCount(position: number) {
  return Math.ceil(position / PAPERBACK_PAGE_SCALE)
}

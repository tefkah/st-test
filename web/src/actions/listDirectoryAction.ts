"use server"

import { readdir, stat } from "fs/promises"
import { type Stats } from "node:fs"
import { extname, join } from "node:path"

import { lookup } from "mime-types"

import { hasPermission, nextAuth } from "@/auth/auth"
import { DATA_DIR } from "@/directories"

export type DirectoryFileEntry = {
  name: string
  isDirectory: false
  path: string
  updatedAt: string
  size: number
}

export type DirectoryEntry =
  | { name: string; isDirectory: true; path: string; updatedAt: string }
  | DirectoryFileEntry

const fileTypes = {
  ebook: {
    extensions: [".epub"],
    mimeTypes: ["application/epub+zip", "image/epub"],
  },
  audiobook: {
    extensions: [".m4b", ".m4a", ".zip"],
    mimeTypes: ["audio/*", "video/*"],
  },
}

export async function listDirectoryAction(
  /** null means data dir for server import */
  directory: string | null,
  types: ("ebook" | "audiobook")[] = ["ebook", "audiobook"],
): Promise<{ directory: string; entries: DirectoryEntry[] }> {
  const session = await nextAuth.auth()
  if (!hasPermission("bookCreate", session?.user)) {
    throw new Error("Forbidden")
  }

  const dataDir = directory ?? DATA_DIR.replace(/([^/])$/, "$1/")

  let entries: string[]
  try {
    entries = await readdir(dataDir)
  } catch {
    return { directory: dataDir, entries: [] }
  }

  const entryStats = (
    await Promise.all(
      entries.map(async (entry) => {
        try {
          const stats = await stat(join(dataDir, entry))
          return [entry, stats] as const
        } catch {
          return null
        }
      }),
    )
  ).filter((entry): entry is readonly [string, Stats] => !!entry)

  const filteredEntries = entryStats.filter(([filename, stats]) => {
    const isDirectory = stats.isDirectory()
    if (isDirectory) return true

    const extName = extname(filename)

    const matches = types.some((type) => {
      return fileTypes[type].extensions.some(
        (extension) => extName === extension,
      )
    })

    if (matches) return true

    const contentType = lookup(filename)

    if (!contentType) return false

    return types.some((type) => {
      return fileTypes[type].mimeTypes.some((mimeType) =>
        contentType.startsWith(mimeType.slice(0, mimeType.length - 1)),
      )
    })
  })

  return {
    directory: dataDir,
    entries: filteredEntries.map(([filename, stats]) => {
      const path = join(dataDir, filename)
      const isDirectory = stats.isDirectory()
      return {
        name: filename,
        isDirectory,
        path: isDirectory ? `${path}/` : path,
        updatedAt: stats.mtime.toISOString(),
        ...(!isDirectory && { size: stats.size }),
      } as DirectoryEntry
    }),
  }
}

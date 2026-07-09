import assert from "node:assert"
import { join } from "node:path"
import { describe, it } from "node:test"

void describe("Watcher", () => {
  void it("detects a new epub file added to a watched directory", async () => {
    const { setupTestDb, seedBooks } = await import(
      "@/__tests__/harness/testDb"
    )
    using _db = setupTestDb()

    const { ASSETS_DIR } = await import("@/directories")
    seedBooks(_db, [
      {
        title: "Book 1",
        ebook: join(ASSETS_DIR, "Book 1", "moby-dick.epub"),
      },
      {
        title: "Book 2",
        // using the same filepath as Book 1, sneaky
        readaloud: join(ASSETS_DIR, "Book 1", "moby-dick.epub"),
      },
    ])

    const { filepathIsUsedByOtherBook } = await import("@/assets/fs")

    const { getBooks } = await import("@/database/books")
    const books = await getBooks()
    const book1 = books.find((b) => b.title === "Book 1")

    const otherBooks = await filepathIsUsedByOtherBook(book1!.uuid)
    assert.strictEqual(otherBooks.length, 1)
    assert.strictEqual(
      otherBooks[0]?.readaloudsWithSameFilepath[0]?.title,
      "Book 2",
    )

    const { shouldDeleteFiles } = await import("@/assets/fs")
    const results = await shouldDeleteFiles(book1!)
    assert.strictEqual(results.length, 1)
    assert.strictEqual(results[0]?.removed, false)
    assert.match(results[0].reason ?? "", /is used by the readaloud of Book 2/)
    assert.strictEqual(
      results[0].filepath,
      join(ASSETS_DIR, "Book 1", "moby-dick.epub"),
    )
    assert.strictEqual(results[0].type, "ebook")
  })
})

import { useLocalSearchParams } from "expo-router"
import { useEffect } from "react"

import { Epub } from "@/components/Epub"
import { LoadingView } from "@/components/LoadingView"
import { NewerPositionDialog } from "@/components/NewerPositionDialog"
import { confirmLocalPosition } from "@/database/positions"
import { useIsFocused } from "@/hooks/useIsFocused"
import { useIsNotBackground } from "@/hooks/useIsNotBackground"
import { getHrefChapterTitle } from "@/links"
import { serverPositionUpdated } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

function getTocForFormat(
  book: NonNullable<ReturnType<typeof useGetBookQuery>["data"]>,
  format: "readaloud" | "ebook",
) {
  if (format === "readaloud") return book.readaloud?.epubManifest?.toc
  return book.ebook?.manifest?.toc
}

export default function BookScreen() {
  const { uuid, format } = useLocalSearchParams() as {
    uuid: UUID
    format: "readaloud" | "ebook"
  }

  const dispatch = useAppDispatch()

  const { data: book } = useGetBookQuery({ uuid })
  const locator = book?.position?.locator

  const isFocused = useIsFocused()
  const isNotBackground = useIsNotBackground()

  const isAudioLoading = useAppSelector(
    (state) => state.bookshelf.isAudioLoading,
  )

  const newerServerPosition = useAppSelector(
    (state) => state.bookshelf.newerServerPosition,
  )

  useEffect(() => {
    dispatch(bookshelfSlice.actions.bookOpened({ bookUuid: uuid, format }))
  }, [dispatch, format, uuid])

  const handleGoToNewPosition = () => {
    if (!newerServerPosition) return

    dispatch(
      serverPositionUpdated({
        bookUuid: newerServerPosition.bookUuid,
        locator: newerServerPosition.locator,
        timestamp: newerServerPosition.timestamp,
      }),
    )

    dispatch(bookshelfSlice.actions.newerServerPositionDismissed())
  }

  const handleStayHere = () => {
    confirmLocalPosition(uuid)
    dispatch(bookshelfSlice.actions.newerServerPositionDismissed())
  }

  const toc = book ? getTocForFormat(book, format) : undefined
  const href = newerServerPosition?.locator?.href
  const newChapterTitle = href ? getHrefChapterTitle(href, toc) : null

  return book && locator && isFocused && isNotBackground && !isAudioLoading ? (
    <>
      <Epub key={book.uuid} format={format} book={book} locator={locator} />
      <NewerPositionDialog
        newerServerPosition={newerServerPosition}
        chapterTitle={newChapterTitle}
        onGoToNewPosition={handleGoToNewPosition}
        onStayHere={handleStayHere}
      />
    </>
  ) : (
    <LoadingView />
  )
}

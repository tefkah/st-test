import { skipToken } from "@reduxjs/toolkit/query"
import deepmerge from "deepmerge"
import { useLocalSearchParams, useRouter } from "expo-router"
import { ChevronDown, ExternalLink } from "lucide-react-native"
import { TouchableOpacity, View } from "react-native"

import { highlightTints, highlightUnderlines } from "@/colors"
import { LoadingView } from "@/components/LoadingView"
import NoteEditor from "@/components/notes/NoteEditor"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { LiterataFontName } from "@/fonts"
import { useColorTheme } from "@/hooks/useColorTheme"
import { getHrefChapterTitle, positionToPageCount } from "@/links"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  useGetBookPositionsQuery,
  useGetBookPreferencesQuery,
  localApi,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
  useGetHighlightQuery,
  useGetNoteQuery,
  useUpdateNoteContentMutation,
} from "@/store/localApi"
import { getCurrentlyPlayingBookUuid } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

export default function NoteScreen() {
  const router = useRouter()
  const { uuid } = useLocalSearchParams<{ uuid: UUID }>()

  const { data: note } = useGetNoteQuery({ uuid })

  const [updateNote] = useUpdateNoteContentMutation()
  const dispatch = useAppDispatch()

  const currentBook = useAppSelector(getCurrentlyPlayingBookUuid)

  if (!note) return <LoadingView />

  return (
    <View className="pb-safe relative flex-1 gap-4 px-4">
      <View className="mb-2 -ml-2 w-full flex-row items-center pt-3">
        <TouchableOpacity
          onPress={() => {
            router.back()
          }}
        >
    <View className="android:pt-safe pb-safe relative flex-1 gap-4 px-4">
        </TouchableOpacity>
        <Text variant="h3">Edit note</Text>
      </View>
      <TouchableOpacity
        className="bg-secondary relative mx-2 my-2 rounded-lg p-4"
        onPress={async () => {
          if (currentBook !== note.bookUuid) return

          router.dismiss()

          const book = await dispatch(
            localApi.endpoints.getBook.initiate(
              { uuid: note.bookUuid },
              { subscribe: false, forceRefetch: true },
            ),
          ).unwrap()

          dispatch(
            bookmarkPressed({
              bookUuid: note.bookUuid,
              locator: note.locator,
              timestamp: Date.now(),
              currentLocator: book?.position?.locator,
            }),
          )
        }}
      >
        {note.highlightUuid && (
          <Highlight uuid={note.highlightUuid} bookUuid={note.bookUuid} />
        )}
        {note.locator && (
          <Locator locator={note.locator} bookUuid={note.bookUuid} />
        )}
        {currentBook === note.bookUuid && (
          <View className="absolute top-4 right-4">
            <Icon
              as={ExternalLink}
              size={16}
              className="text-accent-foreground"
            />
          </View>
        )}
      </TouchableOpacity>
      <NoteEditor
        initialDoc={note.content}
        onSave={(content) => {
          updateNote({ uuid, content })
          router.back()
        }}
        dom={{ style: { flexGrow: 1 } }}
      />
    </View>
  )
}

function Highlight({ uuid, bookUuid }: { uuid: UUID; bookUuid: UUID }) {
  const { dark } = useColorTheme()
  const { data: highlight } = useGetHighlightQuery({ uuid })

  const { data: book } = useGetBookQuery({ uuid: bookUuid })

  const toc = (book?.readaloud?.epubManifest ?? book?.ebook?.manifest)?.toc
  const title =
    toc && highlight && getHrefChapterTitle(highlight.locator.href, toc)

  const { data: positions } = useGetBookPositionsQuery(
    book
      ? {
          bookUuid: book.uuid,
          format: book.readaloud ? "readaloud" : "ebook",
        }
      : skipToken,
  )

  const chapterPositions = positions?.filter(
    (position) => position.href === highlight?.locator.href,
  )
  const highlightPosition =
    (chapterPositions?.findIndex(
      (position) =>
        (position.locations?.progression ?? 0) >=
        (highlight?.locator.locations?.progression ?? 0),
    ) ?? 0) + 1

  const page = positionToPageCount(highlightPosition)

  const { data: bookPreferences } = useGetBookPreferencesQuery({
    uuid: bookUuid,
  })

  const { data: globalPreferences } = useGetGlobalPreferencesQuery()

  const preferences = bookPreferences
    ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
    : globalPreferences

  if (!highlight) return highlight

  return (
    <>
      <Text className="grow-0 font-bold">{title}</Text>
      {page !== undefined && (
        <Text className="my-2 grow-0 text-sm">Page {page}</Text>
      )}
      <Text
        className="text-foreground grow-0 text-justify underline decoration-solid"
        style={{
          fontFamily:
            preferences?.typography.fontFamily === "Literata"
              ? LiterataFontName
              : preferences?.typography.fontFamily ?? LiterataFontName,
          backgroundColor:
            highlightTints[dark ? "dark" : "light"][highlight.color],
          textDecorationStyle: "solid",
          textDecorationColor:
            highlightUnderlines[dark ? "dark" : "light"][highlight.color],
        }}
      >
        {highlight.locator.text?.highlight}
      </Text>
    </>
  )
}

function Locator({
  locator,
  bookUuid,
}: {
  locator: ReadiumLocator
  bookUuid: UUID
}) {
  const { data: book } = useGetBookQuery({ uuid: bookUuid })

  const toc = (book?.readaloud?.epubManifest ?? book?.ebook?.manifest)?.toc
  const title = toc && getHrefChapterTitle(locator.href, toc)

  const { data: positions } = useGetBookPositionsQuery(
    book
      ? {
          bookUuid: book.uuid,
          format: book.readaloud ? "readaloud" : "ebook",
        }
      : skipToken,
  )

  const { data: bookPreferences } = useGetBookPreferencesQuery({
    uuid: bookUuid,
  })

  const { data: globalPreferences } = useGetGlobalPreferencesQuery()

  const preferences = bookPreferences
    ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
    : globalPreferences

  const chapterPositions = positions?.filter(
    (position) => position.href === locator.href,
  )

  const position =
    (chapterPositions?.findIndex(
      (position) =>
        (position.locations?.progression ?? 0) >=
        (locator.locations?.progression ?? 0),
    ) ?? 0) + 1

  const page = positionToPageCount(position)

  return (
    <>
      <Text className="text-foreground grow-0 font-sans text-sm font-bold">
        {title}
      </Text>
      {page !== undefined && (
        <Text className="text-foreground my-2 grow-0 font-sans text-xs">
          Page {page}
        </Text>
      )}
      <Text
        className="text-foreground grow-0 text-justify"
        style={{
          fontFamily:
            preferences?.typography.fontFamily === "Literata"
              ? LiterataFontName
              : preferences?.typography.fontFamily ?? LiterataFontName,
        }}
      >
        {locator.text?.highlight}
      </Text>
    </>
  )
}

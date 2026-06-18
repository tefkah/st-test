import deepmerge from "deepmerge"
import { useLocalSearchParams, useRouter } from "expo-router"
import { ChevronDown, ExternalLink } from "lucide-react-native"
import { TouchableOpacity, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"

import { highlightTints, highlightUnderlines } from "@/colors"
import { LoadingView } from "@/components/LoadingView"
import NoteEditor from "@/components/notes/NoteEditor"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { type Note } from "@/database/notes"
import { LiterataFontName } from "@/fonts"
import { useColorTheme } from "@/hooks/useColorTheme"
import { positionToPageCount } from "@/links"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  localApi,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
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

  const locator = note.locator ?? note.highlight?.locator

  return (
    <KeyboardAvoidingView
      className="pb-safe relative flex-1 gap-4 px-4"
      behavior="height"
      automaticOffset
    >
      <View className="mb-2 -ml-2 w-full flex-row items-center gap-4 pt-3">
        <TouchableOpacity
          onPress={() => {
            router.back()
          }}
        >
          <Icon as={ChevronDown} size={24} />
        </TouchableOpacity>
        <Text variant="h3">Edit note</Text>
      </View>
      <TouchableOpacity
        className="bg-secondary relative mx-2 my-2 rounded-lg p-4"
        onPress={async () => {
          if (!locator || currentBook !== note.bookUuid) return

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
              locator,
              timestamp: Date.now(),
              currentLocator: book?.position?.locator,
            }),
          )
        }}
      >
        {note.highlightUuid && (
          <Highlight highlight={note.highlight} bookUuid={note.bookUuid} />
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
    </KeyboardAvoidingView>
  )
}

function Highlight({
  highlight,
  bookUuid,
}: {
  highlight: Note["highlight"]
  bookUuid: UUID
}) {
  const { dark } = useColorTheme()

  const { data: book } = useGetBookQuery({ uuid: bookUuid })

  const page =
    highlight?.locator.locations?.position &&
    positionToPageCount(highlight.locator.locations.position)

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
      <Text className="grow-0 font-bold">
        {highlight.locator?.title ?? book?.title}
      </Text>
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

  const { data: bookPreferences } = useGetBookPreferencesQuery({
    uuid: bookUuid,
  })

  const { data: globalPreferences } = useGetGlobalPreferencesQuery()

  const preferences = bookPreferences
    ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
    : globalPreferences

  const page =
    locator.locations?.position &&
    positionToPageCount(locator.locations.position)

  return (
    <>
      <Text className="text-foreground grow-0 font-sans text-sm font-bold">
        {locator.title ?? book?.title}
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

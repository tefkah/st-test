import { skipToken } from "@reduxjs/toolkit/query"
import deepmerge from "deepmerge"
import { Link } from "expo-router"
import { Trash2 } from "lucide-react-native"
import { Node } from "prosemirror-model"
import { useMemo } from "react"
import { Pressable } from "react-native"
import { ScrollView } from "react-native-gesture-handler"
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable"

import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Stack } from "@/components/ui/Stack"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { schema } from "@/database/notes/schema"
import { LiterataFontName } from "@/fonts"
import { getHrefChapterTitle, positionToPageCount } from "@/links"
import {
  useDeleteNoteMutation,
  useGetBookNotesQuery,
  useGetBookPositionsQuery,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
} from "@/store/localApi"
import { type UUID } from "@/uuid"

interface Props {
  bookUuid?: UUID | undefined
  format?: "readaloud" | "ebook" | "audiobook" | undefined
}

export function Notes({ bookUuid, format }: Props) {
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  const { data: notes } = useGetBookNotesQuery(
    bookUuid ? { bookUuid } : skipToken,
  )
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const toc =
    format === "readaloud"
      ? book?.readaloud?.epubManifest?.toc
      : format === "ebook"
        ? book?.ebook?.manifest?.toc
        : undefined

  const noteTitles = useMemo(() => {
    return (
      notes?.map((note) => {
        return (
          (toc ? getHrefChapterTitle(note.locator.href, toc) : null) ??
          note.locator.title ??
          "Untitled chapter"
        )
      }) ?? []
    )
  }, [notes, toc])

  const { data: positions } = useGetBookPositionsQuery(
    bookUuid && (format === "readaloud" || format === "ebook")
      ? { bookUuid, format }
      : skipToken,
  )

  const notePages = useMemo(() => {
    if (!positions) return []

    return (
      notes?.map((note) => {
        const chapterPositions = positions.filter(
          (position) => position.href === note.locator.href,
        )
        const notePosition =
          (chapterPositions.findIndex(
            (position) =>
              (position.locations?.progression ?? 0) >=
              (note.locator.locations?.progression ?? 0),
          ) ?? 0) + 1

        const notePage = positionToPageCount(notePosition)
        return notePage
      }) ?? []
    )
  }, [notes, positions])

  const { data: bookPreferences } = useGetBookPreferencesQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

  const { data: globalPreferences } = useGetGlobalPreferencesQuery()

  const preferences = useMemo(
    () =>
      bookPreferences
        ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
        : globalPreferences,
    [globalPreferences, bookPreferences],
  )

  const [deleteNote] = useDeleteNoteMutation()

  if (!notes || !bookUuid) return null

  if (!notes.length) {
    return (
      <Stack className="flex-1 items-center justify-center px-8 py-12">
        <Text className="text-muted-foreground text-conter">
          No notes yet! Try adding some by long pressing on the text to make a
          selection, or tapping an existing highlight to add a note.
        </Text>
      </Stack>
    )
  }

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-2 pt-2"
      contentContainerStyle={{ paddingBottom }}
    >
      {notes.map((note, index) => (
        <Swipeable
          key={note.uuid}
          renderRightActions={() => (
            <Button
              className="align-center h-full w-20 justify-center bg-red-500 sm:h-full sm:w-20"
              variant="destructive"
              onPress={() => {
                deleteNote({
                  uuid: note.uuid,
                })
              }}
            >
              <Icon as={Trash2} size={24} className="text-white" />
            </Button>
          )}
        >
          <Link
            key={note.uuid}
            href={{ pathname: "note/[uuid]", params: { uuid: note.uuid } }}
            replace
            asChild
          >
            <Pressable className="h-auto flex-col items-start gap-2 rounded-md border border-transparent px-3 py-3">
              <Text className="text-sm font-bold">{noteTitles[index]}</Text>
              {note.locator.locations?.position != null && (
                <Text className="text-xs">Page {notePages[index]}</Text>
              )}
              {note.locator.text?.highlight && (
                <Text
                  className="text-sm"
                  style={{
                    fontFamily:
                      preferences?.typography.fontFamily === "Literata"
                        ? LiterataFontName
                        : preferences?.typography.fontFamily ??
                          LiterataFontName,
                  }}
                >
                  {note.locator.text.highlight}
                </Text>
              )}
              <Text className="text-sm" numberOfLines={2}>
                {Node.fromJSON(schema, note.content).textContent}
              </Text>
            </Pressable>
          </Link>
        </Swipeable>
      ))}
    </ScrollView>
  )
}

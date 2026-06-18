import {
  Button as BaseUIButton,
  Host,
  Row as BaseRow,
  Text as BaseUIText,
} from "@expo/ui"
import { skipToken } from "@reduxjs/toolkit/query"
import deepmerge from "deepmerge"
import { Link, useRouter } from "expo-router"
import { Trash2 } from "lucide-react-native"
import { Node } from "prosemirror-model"
import { useMemo } from "react"
import { Pressable } from "react-native"
import { ScrollView } from "react-native-gesture-handler"
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable"
import { withUniwind } from "uniwind"

import { highlightTints, highlightUnderlines } from "@/colors"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Stack } from "@/components/ui/Stack"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { schema } from "@/database/notes/schema"
import { LiterataFontName } from "@/fonts"
import { useColorTheme } from "@/hooks/useColorTheme"
import { cn } from "@/lib/utils"
import { positionToPageCount } from "@/links"
import {
  useCreateDetachedNoteMutation,
  useCreateNoteFromLocatorMutation,
  useDeleteNoteMutation,
  useGetBookNotesQuery,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
} from "@/store/localApi"
import { type UUID, randomUUID } from "@/uuid"

const UIButton = withUniwind(BaseUIButton)
const UIText = withUniwind(BaseUIText, {
  textStyle: {
    fromClassName: "className",
  },
})
const Row = withUniwind(BaseRow, {
  spacing: {
    fromClassName: "className",
    styleProperty: "gap",
  },
  alignment: {
    fromClassName: "className",
    styleProperty: "alignItems",
  },
  style: {
    fromClassName: "className",
  },
})

interface Props {
  bookUuid?: UUID | undefined
}

export function Notes({ bookUuid }: Props) {
  const router = useRouter()

  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  const { data: notes } = useGetBookNotesQuery(
    bookUuid ? { bookUuid } : skipToken,
  )
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

  const { data: bookPreferences } = useGetBookPreferencesQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const { dark } = useColorTheme()

  const { data: globalPreferences } = useGetGlobalPreferencesQuery()

  const preferences = useMemo(
    () =>
      bookPreferences
        ? globalPreferences && deepmerge(globalPreferences, bookPreferences)
        : globalPreferences,
    [globalPreferences, bookPreferences],
  )

  const [deleteNote] = useDeleteNoteMutation()
  const [createNoteFromLocator] = useCreateNoteFromLocatorMutation()
  const [createDetachedNote] = useCreateDetachedNoteMutation()

  if (!book || !notes || !bookUuid) return null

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
      contentContainerClassName="px-2 pt-2 items-center"
      contentContainerStyle={{ paddingBottom }}
    >
      <Host matchContents>
        <UIButton
          className="py-2"
          variant="text"
          onPress={async () => {
            const noteUuid = randomUUID()
            const locator = book.position?.locator
            if (!locator) {
              await createDetachedNote({
                uuid: noteUuid,
                bookUuid,
              })
            } else {
              await createNoteFromLocator({
                uuid: noteUuid,
                bookUuid,
                locator,
              })
            }

            router.push({
              pathname: "note/[uuid]",
              params: { uuid: noteUuid },
            })
          }}
        >
          <Row className="items-center gap-2">
            <UIText className="text-foreground text-base">Create note</UIText>
          </Row>
        </UIButton>
      </Host>
      {notes.map((note) => {
        const locator = note.locator ?? note.highlight?.locator
        return (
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
                {locator?.title && (
                  <Text className="text-sm font-bold">{locator?.title}</Text>
                )}
                {locator?.locations?.position != null && (
                  <Text className="text-xs">
                    Page {positionToPageCount(locator.locations.position)}
                  </Text>
                )}
                {locator?.text?.highlight && (
                  <Text
                    className={cn(
                      "text-sm",
                      note.highlight && "underline decoration-solid",
                    )}
                    style={{
                      fontFamily:
                        preferences?.typography.fontFamily === "Literata"
                          ? LiterataFontName
                          : preferences?.typography.fontFamily ??
                            LiterataFontName,
                      ...(note.highlight && {
                        backgroundColor:
                          highlightTints[dark ? "dark" : "light"][
                            note.highlight.color
                          ],
                        textDecorationColor:
                          highlightUnderlines[dark ? "dark" : "light"][
                            note.highlight.color
                          ],
                      }),
                    }}
                  >
                    {locator.text.highlight}
                  </Text>
                )}
                <Text className="text-sm" numberOfLines={2}>
                  {Node.fromJSON(schema, note.content).textContent}
                </Text>
              </Pressable>
            </Link>
          </Swipeable>
        )
      })}
    </ScrollView>
  )
}

import { skipToken } from "@reduxjs/toolkit/query"
import deepmerge from "deepmerge"
import { useMemo } from "react"
import { View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { highlightTints, highlightUnderlines } from "@/colors"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Stack } from "@/components/ui/Stack"
import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { LiterataFontName } from "@/fonts"
import { useColorTheme } from "@/hooks/useColorTheme"
import { positionToPageCount } from "@/links"
import { bookmarkPressed } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"
import {
  useGetBookHighlightsQuery,
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useGetGlobalPreferencesQuery,
} from "@/store/localApi"
import { type UUID } from "@/uuid"

interface Props {
  bookUuid?: UUID | undefined
  onClose?: () => void
}

export function Highlights({ bookUuid, onClose }: Props) {
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  const dispatch = useAppDispatch()
  const { dark } = useColorTheme()
  const { data: highlights } = useGetBookHighlightsQuery(
    bookUuid ? { bookUuid } : skipToken,
  )
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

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

  if (!highlights || !bookUuid) return null

  if (!highlights.length) {
    return (
      <Stack className="flex-1 items-center justify-center px-8 py-12">
        <Text className="text-muted-foreground text-center">
          No highlights yet! Try adding some by long pressing on the text to
          make a selection.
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
      {highlights.map((highlight) => (
        <View key={highlight.uuid} className="py-0.5">
          <Button
            onPress={async () => {
              dispatch(
                bookmarkPressed({
                  bookUuid,
                  locator: highlight.locator,
                  timestamp: Date.now(),
                  currentLocator: book?.position?.locator,
                }),
              )
              onClose?.()
            }}
            variant="ghost"
            className="active:bg-secondary h-auto flex-col items-start rounded-md border border-transparent px-3 py-3 sm:h-auto"
          >
            <Text className="text-sm font-bold">{highlight.locator.title}</Text>
            {highlight.locator.locations?.position && (
              <Text className="my-2 text-xs">
                Page{" "}
                {positionToPageCount(highlight.locator.locations?.position)}
              </Text>
            )}
            {highlight.locator.text?.highlight && (
              <Text
                className="text-sm underline decoration-solid"
                style={{
                  fontFamily:
                    preferences?.typography.fontFamily === "Literata"
                      ? LiterataFontName
                      : preferences?.typography.fontFamily ?? LiterataFontName,
                  backgroundColor:
                    highlightTints[dark ? "dark" : "light"][highlight.color],
                  textDecorationColor:
                    highlightUnderlines[dark ? "dark" : "light"][
                      highlight.color
                    ],
                }}
              >
                {highlight.locator.text.highlight}
              </Text>
            )}
          </Button>
        </View>
      ))}
    </ScrollView>
  )
}

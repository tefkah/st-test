import Clipboard from "@react-native-clipboard/clipboard"
import { skipToken } from "@reduxjs/toolkit/query"
import {
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useColorTheme } from "@/hooks/useColorTheme"
import { CopyIcon } from "@/icons/CopyIcon"
import { TrashIcon } from "@/icons/TrashIcon"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import {
  useCreateHighlightMutation,
  useDeleteHighlightMutation,
  useGetBookQuery,
  useGetHighlightQuery,
  useUpdateHighlightMutation,
} from "@/store/localApi"
import { type UUID, randomUUID } from "@/uuid"

import { HighlightColorPicker } from "./HighlightColorPicker"
import { Button } from "./ui/button"
import { Icon } from "./ui/icon"
import { ChevronDown, NotebookIcon, NotebookPenIcon } from "lucide-react-native"
import { useContext, useState } from "react"
import NoteEditor from "./NoteEditor"
import { getHrefChapterTitle, positionToPageCount } from "@/links"
import { PortalContext } from "./ui/portal-context"
import { Portal } from "@rn-primitives/portal"

type Props = {
  bookUuid: UUID
  x: number
  y: number
  locator: ReadiumLocator
  existingHighlight?: UUID | null
  onClose: () => void
}

export function SelectionMenu({
  bookUuid,
  x,
  y,
  locator,
  existingHighlight: highlightUuid,
  onClose,
}: Props) {
  const [showNoteEditor, setShowNoteEditor] = useState(false)
  const dimensions = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { dark, background } = useColorTheme()
  const [createHighlight] = useCreateHighlightMutation()
  const [updateHighlight] = useUpdateHighlightMutation()
  const [deleteHighlight] = useDeleteHighlightMutation()
  const { data: existingHighlight } = useGetHighlightQuery(
    highlightUuid ? { uuid: highlightUuid } : skipToken,
  )
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

  const toc = book?.readaloud?.epubManifest?.toc
  const highlightTitle =
    toc &&
    existingHighlight &&
    getHrefChapterTitle(existingHighlight.locator.href, toc)

  const positions = book?.readaloud?.positions

  const chapterPositions = positions?.filter(
    (position) => position.href === existingHighlight?.locator.href,
  )
  const highlightPosition =
    (chapterPositions?.findIndex(
      (position) =>
        (position.locations?.progression ?? 0) >=
        (existingHighlight?.locator.locations?.progression ?? 0),
    ) ?? 0) + 1

  const highlightPage = positionToPageCount(highlightPosition)

  const portalHostName = useContext(PortalContext)

  const numIcons = existingHighlight ? 7 : 6
  const panelWidth = numIcons * (24 + 16)
  const leftOffset = Math.max(
    16, // Minimum left padding
    Math.min(x - panelWidth / 2, dimensions.width - panelWidth - 16), // Prevent overflow on the right side
  )

  return (
    <>
      <View
        style={[
          styles.menu,
          {
            backgroundColor: background,
            top: Math.max(y - 40, insets.top),
            left: leftOffset,
          },
        ]}
      >
        <HighlightColorPicker
          value={existingHighlight?.color}
          onChange={(color) => {
            if (existingHighlight) {
              updateHighlight({ highlightId: existingHighlight.uuid, color })
              onClose()
              return
            }

            createHighlight({
              highlightId: randomUUID(),
              color,
              locator,
              bookUuid,
            })
            onClose()
          }}
        />
        <Pressable
          accessibilityLabel="Copy selected text"
          accessibilityRole="button"
          style={styles.copyButton}
          onPress={() => {
            Clipboard.setString(
              (
                existingHighlight?.locator ?? locator
              ).text?.highlight?.toString() ?? "",
            )
            onClose()
          }}
        >
          <CopyIcon />
        </Pressable>
        {existingHighlight && (
          <>
            <Button
              variant="ghost"
              size="icon"
              onPress={() => {
                setShowNoteEditor(true)
              }}
            >
              <Icon
                as={NotebookPenIcon}
                size={24}
                className="text-foreground"
              />
            </Button>
            <Pressable
            accessibilityLabel="Delete highlight"
            accessibilityRole="button"
              style={styles.trashButton}
              onPress={() => {
                deleteHighlight({ uuid: existingHighlight.uuid })
                onClose()
              }}
            >
              <TrashIcon />
            </Pressable>
          </>
        )}
      </View>
      {existingHighlight && (
        <TouchableOpacity
          accessibilityLabel="Close selection menu"
          accessibilityRole="button"
          style={styles.backdrop}
          onPress={onClose}
        />
      )}
      {existingHighlight && showNoteEditor && (
        <Portal name="note-editor" hostName={portalHostName}>
          <View className="border-secondary bg-background shadow-foreground top-1/12 pb-safe absolute bottom-0 left-0 right-0 z-40 rounded-t-lg border border-b-transparent px-6 pt-4 shadow-sm">
            <View className="-ml-2 mb-2 w-full flex-row items-center pt-3">
              <Button
                variant="ghost"
                size="icon"
                onPress={() => {
                  setShowNoteEditor(false)
                }}
              >
                <Icon as={ChevronDown} size={24} />
              </Button>
            </View>
            <NoteEditor
              onSave={() => {}}
              highlight={existingHighlight}
              title={highlightTitle}
              page={highlightPage}
              readerFontFamily="Literata"
              isDarkMode={dark}
              dom={{ style: { height: "100%" } }}
            />
          </View>
        </Portal>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    zIndex: 1000,
    flexDirection: "row",
    borderRadius: 8,
    shadowRadius: 4,
    shadowOpacity: 0.3,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowColor: "black",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
  button: {
    width: 24,
    height: 24,
    borderRadius: 12,
    margin: 8,
    borderWidth: 1,
    borderColor: "#AAA",
  },
  copyButton: {
    width: 24,
    height: 24,
    margin: 8,
  },
  trashButton: {
    width: 24,
    height: 24,
    margin: 8,
  },
})

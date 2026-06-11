import { Host, Picker } from "@expo/ui"
import {
  useEditorEventCallback,
  useEditorState,
} from "@handlewithcare/react-prosemirror"
import { lift, setBlockType, toggleMark, wrapIn } from "prosemirror-commands"
import { type Attrs, type NodeType } from "prosemirror-model"
import { wrapInList } from "prosemirror-schema-list"
import { type Selection } from "prosemirror-state"
import { useMemo } from "react"
import { Platform, View } from "react-native"

import { Text } from "@/components/ui/text"
import { schema } from "@/database/notes/schema"

import { ToolbarMenu } from "./ToolbarMenu"

const nodeTypeNameMap = {
  paragraph: "Normal",
  heading: (attrs: Attrs) => `Heading ${attrs["level"]}`,
}

export function NoteEditorToolbar() {
  const editorState = useEditorState()

  const onTextblockChange = useEditorEventCallback((view, value: string) => {
    const [nodeType, levelString] = value.split(" ")
    if (!nodeType) return

    const level = levelString && parseInt(levelString, 10)

    if (nodeType === "Normal") {
      setBlockType(schema.nodes.paragraph)(view.state, view.dispatch)
    } else {
      setBlockType(schema.nodes.heading, { level })(view.state, view.dispatch)
    }

    view.focus()
  })

  function getIsInBlockquote(selection: Selection) {
    const { $from } = selection
    for (let d = $from.depth; d >= 0; d--) {
      if ($from.node(d).type === schema.nodes.blockquote) {
        return true
      }
    }
    return false
  }

  const toggleBlockQuote = useEditorEventCallback((view) => {
    const isInBlockquote = getIsInBlockquote(view.state.selection)
    if (isInBlockquote) {
      lift(view.state, view.dispatch)
    } else {
      wrapIn(schema.nodes.blockquote)(view.state, view.dispatch)
    }
    view.focus()
  })

  const isInBlockquote = getIsInBlockquote(editorState.selection)

  const canBlockquote = wrapIn(schema.nodes.blockquote)

  const onWrapInList = useEditorEventCallback((view, listType: NodeType) => {
    wrapInList(listType)(view.state, view.dispatch)
    view.focus()
  })

  const currentTextblock = editorState.selection.$from.parent
  const namer =
    nodeTypeNameMap[currentTextblock.type.name as keyof typeof nodeTypeNameMap]
  const name = typeof namer === "string" ? namer : namer(currentTextblock.attrs)

  const hasBold =
    useMemo(() => {
      let hasBold = false
      editorState.doc.nodesBetween(
        editorState.selection.from,
        editorState.selection.to,
        (node) => {
          if (hasBold) return false
          if (schema.marks.bold.isInSet(node.marks)) {
            hasBold = true
            return false
          }
          return true
        },
      )
      return hasBold
    }, [
      editorState.doc,
      editorState.selection.from,
      editorState.selection.to,
    ]) || schema.marks.bold.isInSet(editorState.storedMarks ?? [])

  const canBold = toggleMark(schema.marks.bold)(editorState)

  const toggleBold = useEditorEventCallback((view) => {
    toggleMark(schema.marks.bold)(view.state, view.dispatch)
  })

  const hasItalic =
    useMemo(() => {
      let hasItalic = false
      editorState.doc.nodesBetween(
        editorState.selection.from,
        editorState.selection.to,
        (node) => {
          if (hasItalic) return false
          if (schema.marks.italic.isInSet(node.marks)) {
            hasItalic = true
            return false
          }
          return true
        },
      )
      return hasItalic
    }, [
      editorState.doc,
      editorState.selection.from,
      editorState.selection.to,
    ]) || schema.marks.italic.isInSet(editorState.storedMarks ?? [])

  const canItalic = toggleMark(schema.marks.italic)(editorState)

  const toggleItalic = useEditorEventCallback((view) => {
    toggleMark(schema.marks.italic)(view.state, view.dispatch)
  })

  return (
    <View className="border-foreground/50 flex-row items-center gap-1 rounded-md border px-2 py-1">
      <Host className="min-w-25" style={{ paddingVertical: 0 }}>
        <Picker selectedValue={name} onValueChange={onTextblockChange}>
          <Picker.Item value="Normal" label="Normal" />
          <Picker.Item value="Heading 1" label="Heading 1" />
          <Picker.Item value="Heading 2" label="Heading 2" />
          <Picker.Item value="Heading 3" label="Heading 3" />
          <Picker.Item value="Blockquote" label="Blockquote" />
        </Picker>
      </Host>
      <ToolbarMenu
        title="Lists"
        actions={[
          {
            id: "bulletList",
            title: "Bullet list",
            ...Platform.select({
              ios: {
                image: "list.bullet",
              },
              android: {},
            }),
          },
          {
            id: "orderedList",
            title: "Numbered list",
            ...Platform.select({
              ios: {
                image: "list.number",
              },
              android: {},
            }),
          },
        ]}
        onPressAction={({ nativeEvent: { event } }) => {
          if (event === "bulletList") onWrapInList(schema.nodes.bulletList)
          else if (event === "orderedList")
            onWrapInList(schema.nodes.orderedList)
        }}
      >
        <View className="min-h-9 items-center justify-center rounded-md border px-2.5 py-1.5">
          <Text className="text-sm">Lists</Text>
        </View>
      </ToolbarMenu>
      <ToolbarMenu
        title="Format"
        actions={[
          {
            id: "bold",
            title: "Bold",
            state: hasBold ? "on" : "off",
            attributes: { disabled: !canBold },
          },
          {
            id: "italic",
            title: "Italic",
            state: hasItalic ? "on" : "off",
            attributes: { disabled: !canItalic },
          },
          {
            id: "blockquote",
            title: "Blockquote",
            state: isInBlockquote ? "on" : "off",
            attributes: { disabled: !canBlockquote },
          },
        ]}
        onPressAction={({ nativeEvent: { event } }) => {
          if (event === "bold") toggleBold()
          else if (event === "italic") toggleItalic()
          else if (event === "blockquote") toggleBlockQuote()
        }}
      >
        <View className="min-h-9 items-center justify-center rounded-md border px-2.5 py-1.5">
          <Text className="text-sm">Format</Text>
        </View>
      </ToolbarMenu>
    </View>
  )
}

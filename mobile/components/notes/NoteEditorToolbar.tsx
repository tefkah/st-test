import {
  useEditorEventCallback,
  useEditorState,
} from "@handlewithcare/react-prosemirror"
import { ListIcon, ListOrderedIcon } from "lucide-react-native"
import { lift, setBlockType, toggleMark, wrapIn } from "prosemirror-commands"
import { type Attrs, type NodeType } from "prosemirror-model"
import { wrapInList } from "prosemirror-schema-list"
import { type Selection } from "prosemirror-state"
import { useMemo, useState } from "react"

import { Icon } from "@/components/ui/icon"
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarTrigger,
} from "@/components/ui/menubar"
import { Text } from "@/components/ui/text"
import { schema } from "@/database/notes/schema"

const nodeTypeNameMap = {
  paragraph: "Normal",
  heading: (attrs: Attrs) => `Heading ${attrs["level"]}`,
}

export function NoteEditorToolbar() {
  const editorState = useEditorState()

  const [value, setValue] = useState<string | undefined>()

  function onValueChange(val: string | undefined) {
    if (typeof val === "string") {
      setValue(val)
      return
    }
    setValue(undefined)
  }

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
    <Menubar value={value} onValueChange={onValueChange}>
      <MenubarMenu value="textblock">
        <MenubarTrigger>
          <Text>{name}</Text>
        </MenubarTrigger>
        <MenubarContent>
          <MenubarRadioGroup value={name} onValueChange={onTextblockChange}>
            <MenubarRadioItem value="Normal">
              <Text>Normal</Text>
            </MenubarRadioItem>
            <MenubarRadioItem value="Heading 1">
              <Text>Heading 1</Text>
            </MenubarRadioItem>
            <MenubarRadioItem value="Heading 2">
              <Text>Heading 2</Text>
            </MenubarRadioItem>
            <MenubarRadioItem value="Heading 3">
              <Text>Heading 3</Text>
            </MenubarRadioItem>
            <MenubarRadioItem value="Blockquote">
              <Text>Blockquote</Text>
            </MenubarRadioItem>
          </MenubarRadioGroup>
        </MenubarContent>
      </MenubarMenu>
      <MenubarMenu value="lists">
        <MenubarTrigger>
          <Text>Lists</Text>
        </MenubarTrigger>
        <MenubarContent>
          <MenubarItem
            onPress={() => {
              onWrapInList(schema.nodes.bulletList)
            }}
          >
            <Icon as={ListIcon} size={16} />
            <Text>Bullet list</Text>
          </MenubarItem>
          <MenubarItem
            onPress={() => {
              onWrapInList(schema.nodes.orderedList)
            }}
          >
            <Icon as={ListOrderedIcon} size={16} />
            <Text>Numbered list</Text>
          </MenubarItem>
        </MenubarContent>
      </MenubarMenu>
      <MenubarMenu value="format">
        <MenubarTrigger>
          <Text>Format</Text>
        </MenubarTrigger>
        <MenubarContent>
          <MenubarCheckboxItem
            disabled={!canBold}
            onCheckedChange={toggleBold}
            checked={!!hasBold}
            closeOnPress
          >
            <Text>Bold</Text>
          </MenubarCheckboxItem>
          <MenubarCheckboxItem
            disabled={!canItalic}
            onCheckedChange={toggleItalic}
            checked={!!hasItalic}
            closeOnPress
          >
            <Text>Italic</Text>
          </MenubarCheckboxItem>
          <MenubarCheckboxItem
            disabled={!canBlockquote}
            onCheckedChange={toggleBlockQuote}
            checked={!!isInBlockquote}
            closeOnPress
          >
            <Text>Blockquote</Text>
          </MenubarCheckboxItem>
        </MenubarContent>
      </MenubarMenu>
    </Menubar>
  )
}

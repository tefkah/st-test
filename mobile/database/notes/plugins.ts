import {
  inputRules,
  markTypeInputRule,
  textblockTypeInputRule,
  wrappingInputRule,
} from "@handlewithcare/prosemirror-inputrules"
import { baseKeymap, chainCommands, toggleMark } from "prosemirror-commands"
import { keymap } from "prosemirror-keymap"
import {
  liftListItem,
  sinkListItem,
  splitListItem,
} from "prosemirror-schema-list"
import { Plugin } from "prosemirror-state"
import { Decoration, DecorationSet } from "prosemirror-view"

import { schema } from "./schema"

const rules = [
  textblockTypeInputRule(
    /(#{1,6}) /,
    schema.nodes.heading,
    (matches) =>
      matches[1] && {
        level: matches[1].length,
      },
  ),
  wrappingInputRule(/^[-*+] $/, schema.nodes.bulletList),
  wrappingInputRule(/(\d+)\. $/, schema.nodes.orderedList, (matches) => ({
    start: matches[1],
    type: "1",
  })),
  wrappingInputRule(/^([a-z])\. $/, schema.nodes.orderedList, (matches) => ({
    start: matches[1],
    type: "a",
  })),
  wrappingInputRule(/^([A-Z]+)\. $/, schema.nodes.orderedList, (matches) => ({
    start: matches[1],
    type: "A",
  })),
  wrappingInputRule(/^([ivxcm]+)\. $/, schema.nodes.orderedList, (matches) => ({
    start: matches[1],
    type: "i",
  })),
  wrappingInputRule(/^([IVXCM]+)\. $/, schema.nodes.orderedList, (matches) => ({
    start: matches[1],
    type: "I",
  })),
  wrappingInputRule(/^> $/, schema.nodes.blockquote),
  markTypeInputRule(/\*\*(?<content>.+)\*\*$/d, schema.marks.bold),
  markTypeInputRule(
    /(?<prefix>[^*])\*(?<content>[^*]+)\*$/d,
    schema.marks.italic,
  ),
  markTypeInputRule(/(?<prefix>^|\s)_(?<content>.+)_$/d, schema.marks.italic),
]

const placeholderPlugin = new Plugin({
  props: {
    decorations(state) {
      if (state.doc.textContent) return DecorationSet.empty
      let firstTextblockBefore = -1
      let firstTextblockAfter = -1
      state.doc.descendants((node, pos) => {
        if (firstTextblockBefore >= 0) return false

        if (!node.isTextblock) return true

        firstTextblockBefore = pos
        firstTextblockAfter = pos + node.nodeSize
        return false
      })

      return DecorationSet.create(state.doc, [
        Decoration.node(firstTextblockBefore, firstTextblockAfter, {
          class: "pm-placeholder",
        }),
      ])
    },
  },
})

export const plugins = [
  keymap({
    ...baseKeymap,
    Enter: chainCommands(
      splitListItem(schema.nodes.listItem),
      baseKeymap["Enter"]!,
    ),
    Tab: sinkListItem(schema.nodes.listItem),
    "Shift-Tab": liftListItem(schema.nodes.listItem),
    "Mod-B": toggleMark(schema.marks.bold),
    "Mod-I": toggleMark(schema.marks.italic),
  }),
  inputRules({ rules }),
  placeholderPlugin,
]

import {
  inputRules,
  markTypeInputRule,
  wrappingInputRule,
} from "@handlewithcare/prosemirror-inputrules"
import { baseKeymap, chainCommands, toggleMark } from "prosemirror-commands"
import { keymap } from "prosemirror-keymap"
import {
  liftListItem,
  sinkListItem,
  splitListItem,
} from "prosemirror-schema-list"

import { schema } from "./schema"

const rules = [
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
  markTypeInputRule(/\*\*(?<content>.+)\*\*/d, schema.marks.bold),
  markTypeInputRule(/\*(?<content>.+)\*/d, schema.marks.italic),
  markTypeInputRule(/_(?<content>.+)_/d, schema.marks.italic),
]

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
]

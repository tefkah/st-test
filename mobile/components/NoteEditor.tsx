"use dom"

import { type ProseMirrorJsonNode } from "@handlewithcare/prosemirror-json"
import { ProseMirror, ProseMirrorDoc } from "@handlewithcare/react-prosemirror"
import { type DOMProps } from "expo/dom"
import { Node } from "prosemirror-model"
import { EditorState } from "prosemirror-state"
import "prosemirror-view/style/prosemirror.css"
import { useState } from "react"

import { highlightTints, highlightUnderlines } from "@/colors"
import { type Highlight } from "@/database/highlights"
import { plugins } from "@/database/notes/plugins"
import { schema } from "@/database/notes/schema"
import "@/global.css"

import { Button } from "./ui/button"
import { Text } from "./ui/text"

interface Props {
  dom?: DOMProps
  static?: boolean
  initialDoc?: ProseMirrorJsonNode
  onSave: (doc: ProseMirrorJsonNode) => void
  highlight: Highlight
  title: string
  page?: number
  readerFontFamily: string
  isDarkMode: boolean
}

export default function NoteEditor({
  static: isStatic = false,
  initialDoc,
  onSave,
  title,
  page,
  highlight,
  readerFontFamily,
  isDarkMode,
}: Props) {
  const [editorState, setEditorState] = useState(() =>
    EditorState.create({
      schema,
      ...(initialDoc && { doc: Node.fromJSON(schema, initialDoc) }),
      plugins,
    }),
  )

  return (
    <>
      <style>{`
      html {
        height: 100%;
      }

      body {
        height: 100%;
        display: flex;
        flex-direction: column;
      }
    `}</style>
      <div className="bg-background flex w-full flex-1 flex-col">
        <p className="text-foreground grow-0 font-sans text-sm font-bold">
          {title}
        </p>
        {page !== undefined && (
          <p className="text-foreground my-2 grow-0 font-sans text-xs">
            Page {page}
          </p>
        )}
        <p
          className="text-foreground grow-0 text-justify text-sm underline decoration-solid"
          style={{
            fontFamily: readerFontFamily,
            backgroundColor:
              highlightTints[isDarkMode ? "dark" : "light"][highlight.color],
            textDecorationColor:
              highlightUnderlines[isDarkMode ? "dark" : "light"][
                highlight.color
              ],
          }}
        >
          {highlight.locator.text?.highlight}
        </p>
        <div className="mt-4 grow overflow-y-auto">
          <ProseMirror
            static={isStatic}
            state={editorState}
            dispatchTransaction={(tr) => {
              setEditorState((prev) => prev.apply(tr))
            }}
            attributes={{
              className: "ProseMirror text-foreground outline-none h-full",
            }}
          >
            <ProseMirrorDoc />
          </ProseMirror>
        </div>
        <Button
          className="grow-0"
          onPress={() => {
            onSave(editorState.doc.toJSON())
          }}
        >
          <Text>Save</Text>
        </Button>
      </div>
    </>
  )
}

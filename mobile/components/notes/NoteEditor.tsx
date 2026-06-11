"use dom"

import { type ProseMirrorJsonNode } from "@handlewithcare/prosemirror-json"
import { ProseMirror, ProseMirrorDoc } from "@handlewithcare/react-prosemirror"
import { type DOMProps } from "expo/dom"
import { Node } from "prosemirror-model"
import { EditorState } from "prosemirror-state"
import "prosemirror-view/style/prosemirror.css"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { plugins } from "@/database/notes/plugins"
import { schema } from "@/database/notes/schema"
import "@/global.css"

import { NoteEditorToolbar } from "./NoteEditorToolbar"

interface Props {
  dom?: DOMProps
  static?: boolean
  initialDoc: ProseMirrorJsonNode
  onSave: (doc: ProseMirrorJsonNode) => void
}

export default function NoteEditor({
  static: isStatic = false,
  initialDoc,
  onSave,
}: Props) {
  const [editorState, setEditorState] = useState(() =>
    EditorState.create({
      schema,
      doc: Node.fromJSON(schema, initialDoc),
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

      .pm-placeholder::before {
        content: "Start typing…";
        opacity: 50%;
        position: absolute;
      }
    `}</style>
      <div className="bg-background flex w-full flex-1 flex-col">
        <div className="mt-4 grow overflow-y-auto">
          <ProseMirror
            static={isStatic}
            state={editorState}
            dispatchTransaction={(tr) => {
              setEditorState((prev) => prev.apply(tr))
            }}
            attributes={{
              className:
                "ProseMirror text-foreground outline-none h-full mt-4 mx-4",
            }}
          >
            <NoteEditorToolbar />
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

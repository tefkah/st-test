import { Schema } from "prosemirror-model"

export const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: {
      group: "block",
      content: "inline*",
      toDOM() {
        return ["p", 0]
      },
      parseDOM: [{ tag: "p" }],
    },
    heading: {
      group: "block",
      content: "inline*",
      marks: "italic link",
      attrs: { level: { default: 1, validate: "number" } },
      defining: true,
      parseDOM: [
        { tag: "h1", attrs: { level: 1 } },
        { tag: "h2", attrs: { level: 2 } },
        { tag: "h3", attrs: { level: 3 } },
        { tag: "h4", attrs: { level: 4 } },
        { tag: "h5", attrs: { level: 5 } },
        { tag: "h6", attrs: { level: 6 } },
      ],
      toDOM(node) {
        return ["h" + node.attrs["level"], 0]
      },
    },
    bulletList: {
      group: "block",
      content: "listItem+",
      toDOM() {
        return ["ul", 0]
      },
      parseDOM: [
        {
          tag: "ul",
        },
      ],
    },
    orderedList: {
      group: "block",
      content: "listItem+",
      attrs: {
        start: { default: 1, validate: "number" },
        type: {
          default: "1",
          validate: (value) => {
            if (!["1", "a", "A", "i", "I"].includes(value)) {
              throw new Error("Invalid ordered list type")
            }
          },
        },
      },
      toDOM(node) {
        return [
          "ol",
          { start: node.attrs["start"], type: node.attrs["type"] },
          0,
        ]
      },
      parseDOM: [
        {
          tag: "ol",
          getAttrs(node) {
            return {
              start: node.hasAttribute("start")
                ? parseInt(node.getAttribute("start")!, 0)
                : 1,
              type: node.getAttribute("type") ?? "1",
            }
          },
        },
      ],
    },
    listItem: {
      content: "paragraph+ block*",
      toDOM() {
        return ["li", 0]
      },
      parseDOM: [{ tag: "li" }],
    },
    blockquote: {
      group: "block",
      content: "block+",
      defining: true,
      toDOM() {
        return ["blockquote", 0]
      },
      parseDOM: [{ tag: "blockquote" }],
    },
  },
  marks: {
    bold: {
      toDOM() {
        return ["strong", 0]
      },
      parseDOM: [
        { tag: "strong" },
        // This works around a Google Docs misbehavior where
        // pasted content will be inexplicably wrapped in `<b>`
        // tags with a font-weight normal.
        {
          tag: "b",
          getAttrs: (node: HTMLElement) =>
            node.style.fontWeight != "normal" && null,
        },
        { style: "font-weight=400", clearMark: (m) => m.type.name == "strong" },
        {
          style: "font-weight",
          getAttrs: (value: string) =>
            /^(bold(er)?|[5-9]\d{2,})$/.test(value) && null,
        },
      ],
    },
    italic: {
      toDOM() {
        return ["em", 0]
      },
      parseDOM: [
        { tag: "i" },
        { tag: "em" },
        { style: "font-style=italic" },
        { style: "font-style=normal", clearMark: (m) => m.type.name == "em" },
      ],
    },
    link: {
      attrs: {
        href: { validate: "string" },
        title: { default: null, validate: "string|null" },
      },
      inclusive: false,
      parseDOM: [
        {
          tag: "a[href]",
          getAttrs(dom: HTMLElement) {
            return {
              href: dom.getAttribute("href"),
            }
          },
        },
      ],
      toDOM(node) {
        return ["a", { href: node.attrs["href"] }, 0]
      },
    },
  },
})

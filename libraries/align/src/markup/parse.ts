import {
  argument,
  choice,
  command,
  constant,
  merge,
  message,
  object,
  option,
  withDefault,
} from "@optique/core"
import { path } from "@optique/run/valueparser"

import {
  autoUpgradeParser,
  granularityParser,
  languageParser,
  loggingParser,
  removeNcxParser,
} from "../common/parse.ts"

export const markupCommand = command(
  "markup",
  merge(
    object({
      action: constant("markup"),
      input: argument(
        path({
          mustExist: true,
          type: "file",
          extensions: [".epub"],
          metavar: "INPUT_PATH",
        }),
      ),
      output: argument(
        path({ type: "file", extensions: [".epub"], metavar: "OUTPUT_PATH" }),
      ),
      rubyContent: withDefault(
        option("--ruby-content", choice(["base", "annotation"]), {
          description: message`Which side of <ruby> elements to feed into alignment: "base" (default; e.g. kanji) or "annotation" (the <rt>/<rtc> reading hints, e.g. furigana). Useful for Japanese audiobooks where the narrator may follow either side.`,
        }),
        "base",
      ),
    }),
    granularityParser,
    autoUpgradeParser,
    removeNcxParser,
    languageParser,
    loggingParser,
  ),
  {
    description: message`Mark up an EPUB file at the provided granularity level`,
  },
)

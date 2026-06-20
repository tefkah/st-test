import standaloneCode from "ajv/dist/standalone"
import { ajv, validate } from "./validate"
const standalone = standaloneCode(ajv, validate)

import fs from "fs"

fs.writeFileSync(new URL("./validate-esm.js", import.meta.url), standalone)

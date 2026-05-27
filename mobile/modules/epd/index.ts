import EpdModule from "./src/EpdModule"

export async function enterFastMode() {
  await EpdModule.enterFastMode()
}

export async function enterReaderMode() {
  await EpdModule.enterReaderMode()
}

export async function triggerScreenClear() {
  await EpdModule.triggerScreenClear()
}

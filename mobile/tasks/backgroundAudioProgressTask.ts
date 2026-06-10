import { AppRegistry } from "react-native"

import { logger } from "@/logger"
import { syncPositions } from "@/store/listeners/positionSyncListener"
import { persistAudioProgress } from "@/store/persistence/audioProgress"
import { store } from "@/store/store"
import { type UUID } from "@/uuid"

export const BACKGROUND_AUDIO_PROGRESS_TASK = "StorytellerBackgroundProgress"

type BackgroundAudioProgressData = {
  bookUuid?: string
  relativeUri?: string
  position?: number
  timestamp?: number
  format?: string
  locator?: unknown
}

async function backgroundAudioProgressTask(
  data: BackgroundAudioProgressData,
): Promise<void> {
  try {
    const { bookUuid, relativeUri, position, timestamp, format, locator } = data

    if (format !== "audiobook" && format !== "readaloud") return
    if (!bookUuid || position === undefined) {
      logger.debug("backgroundAudioProgressTask: incomplete payload, skipping")
      return
    }
    if (format === "audiobook" && !relativeUri) {
      logger.debug("backgroundAudioProgressTask: incomplete audiobook payload, skipping")
      return
    }

    const persisted = await persistAudioProgress({
      bookUuid: bookUuid as UUID,
      ...(relativeUri ? { relativeUri } : {}),
      position,
      timestamp: timestamp ?? Date.now(),
      format,
      locator,
    })

    if (!persisted) return

    try {
      await syncPositions(store.dispatch)
    } catch (e) {
      logger.debug(
        `backgroundAudioProgressTask: server sync failed: ${String(e)}`,
      )
    }
  } catch (e) {
    logger.error(`backgroundAudioProgressTask failed: ${String(e)}`)
  }
}

AppRegistry.registerHeadlessTask(
  BACKGROUND_AUDIO_PROGRESS_TASK,
  () => backgroundAudioProgressTask,
)

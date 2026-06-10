import { AppRegistry } from "react-native"

import {
  BACKGROUND_AUDIO_PROGRESS_TASK,
  backgroundAudioProgressTask,
} from "./backgroundAudioProgressTask"

AppRegistry.registerHeadlessTask(
  BACKGROUND_AUDIO_PROGRESS_TASK,
  () => backgroundAudioProgressTask,
)

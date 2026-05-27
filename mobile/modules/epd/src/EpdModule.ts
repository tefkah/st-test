import { NativeModule, requireNativeModule } from "expo-modules-core"

declare class EpdModule extends NativeModule {
  enterFastMode(): Promise<void>
  enterReaderMode(): Promise<void>
  triggerScreenClear(): Promise<void>
}

export default requireNativeModule<EpdModule>("Epd")

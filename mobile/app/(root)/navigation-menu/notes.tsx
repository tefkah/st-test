import { useGlobalSearchParams } from "expo-router"
import { View } from "react-native"

import { Notes } from "@/components/toolbarItems/navigation/Notes"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook" | "audiobook"
}

export default function NotesScreen() {
  const { uuid, format } = useGlobalSearchParams<NavigationMenuParams>()

  return (
    <View className="bg-background flex-1">
      <Notes bookUuid={uuid} format={format} />
    </View>
  )
}

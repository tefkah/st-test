import * as DocumentPicker from "expo-document-picker"
import { router } from "expo-router"
import { EllipsisVertical, FileUp, Settings } from "lucide-react-native"
import {  Image, Text, TouchableOpacity , } from "react-native"


import { BookSearch } from "@/components/BookSearch"
import { Group } from "@/components/ui/Group"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Icon } from "@/components/ui/icon"
import { bookImported } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"




async function pickBookFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/epub+zip", "application/epub"],
    copyToCacheDirectory: true,
  })

  if (result.canceled || !result.assets[0]) return null

  return result.assets[0].uri
}

export function Header({options}: {options: any}){
    const dispatch = useAppDispatch()
  return <Group className="items-center gap-2 px-2 pt-safe">
<TouchableOpacity
  onPress={() => {
    // scrollViewRef.current?.scrollTo({ y: 0, animated: true })
  }}
>
  <Image
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    source={require("../../assets/Storyteller_Logo.png")}
    className="h-12 w-12"
  />
</TouchableOpacity>
<BookSearch />
<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <TouchableOpacity >
      <Icon as={EllipsisVertical} size={24} className="text-primary" />
    </TouchableOpacity>
  </DropdownMenuTrigger>

  <DropdownMenuContent align="end">
    <DropdownMenuItem
      onPress={async () => {
        const uri = await pickBookFile()
        if (uri) dispatch(bookImported({ url: uri }))
      }}
    >
      <Icon as={FileUp} size={18} className="text-foreground" />
      <Text>Import book</Text>
    </DropdownMenuItem>

    <DropdownMenuItem onPress={() => router.push("/settings")}>
      <Icon as={Settings} size={18} className="text-foreground" />
      <Text>Settings</Text>
    </DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
</Group> }
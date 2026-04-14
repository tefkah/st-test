import { View } from "react-native"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Text } from "@/components/ui/text"
import { type NewerServerPosition } from "@/store/slices/bookshelfSlice"

type Props = {
  newerServerPosition: NewerServerPosition | null
  chapterTitle: string | null
  onGoToNewPosition: () => void
  onStayHere: () => void
}

function formatPositionDetails(
  progression: number,
  chapterTitle: string | null,
) {
  const percent = `${Math.round(progression * 100)}%`

  if (!chapterTitle) {
    return `${percent}`
  }

  return `${chapterTitle} (${percent})`
}

export function NewerPositionDialog({
  newerServerPosition,
  chapterTitle,
  onGoToNewPosition,
  onStayHere,
}: Props) {
  const details = newerServerPosition
    ? formatPositionDetails(newerServerPosition.progression, chapterTitle)
    : ""

  return (
    <AlertDialog open={newerServerPosition !== null}>
      <AlertDialogContent className="max-w-[80vw]">
        <AlertDialogHeader>
          <AlertDialogTitle>Server Has Newer Position</AlertDialogTitle>
          <AlertDialogDescription>
            Another device has synced a more recent reading position. Would you
            like to go to that location?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <View className="flex flex-col gap-1">
          <Text className="text-muted-foreground text-left text-xs font-bold">
            Position
          </Text>
          <Text className="text-muted-foreground text-left text-sm">
            {details}
          </Text>
        </View>
        <AlertDialogFooter>
          <AlertDialogCancel onPress={onStayHere}>
            <Text>Stay Here</Text>
          </AlertDialogCancel>
          <AlertDialogAction onPress={onGoToNewPosition}>
            <Text>Go to New Position</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

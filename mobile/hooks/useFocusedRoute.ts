import { type NavigationState } from "@react-navigation/native"
import { useNavigation } from "expo-router"
import { useEffect, useState } from "react"

export function useFocusedRoute() {
  const navigation = useNavigation("/(root)")
  const [route, setRoute] = useState(
    navigation.getState()?.routes[navigation.getState()?.index ?? 0],
  )

  useEffect(() => {
    function onStateChange(event: { data: { state: NavigationState } }) {
      setRoute(event.data.state.routes[event.data.state.index])
    }
    navigation.addListener("state", onStateChange)

    return () => {
      navigation.removeListener("state", onStateChange)
    }
  }, [navigation])

  return route
}

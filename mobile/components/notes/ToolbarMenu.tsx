/**
 * ToolbarMenu — web implementation using a native <select> element.
 *
 * In a WebView (WKWebView on iOS, WebView on Android), <select> opens the
 * platform-native picker UI: a UIPickerView/UIAlertController sheet on iOS
 * and an AlertDialog on Android. It's genuinely native, but it presents from
 * the bottom rather than as a popover anchored to the trigger — different from
 * what MenuView gives you natively, though equally platform-idiomatic.
 *
 * Pattern used for both menu types:
 *   - The placeholder <option> (the title) acts as the visible trigger label.
 *   - Selecting any real option fires the action then immediately resets the
 *     select back to the placeholder, so it always reads "Lists" / "Format"
 *     rather than showing the last-chosen item.
 *   - Format items with state='on' display a ✓ prefix so the active state is
 *     visible when the picker opens, matching the native checkmark behaviour.
 *
 * Note: The `children` prop (the RN View/Text trigger from EditorToolbar) is
 * intentionally ignored — the <select> element is its own trigger on web.
 */

import { type MenuComponentProps } from "@expo/ui/community/menu"

export function ToolbarMenu({
  title,
  actions,
  onPressAction,
}: MenuComponentProps) {
  return (
    <select
      defaultValue=""
      onChange={(e) => {
        const id = e.currentTarget.value
        if (id) {
          onPressAction?.({ nativeEvent: { event: id } })
          e.currentTarget.value = ""
        }
      }}
      className="active:bg-background/50 w-min cursor-pointer appearance-none rounded-md bg-transparent px-2.5 py-1.5 text-sm"
    >
      <option value="" disabled>
        {title ?? "Menu"}
      </option>

      {actions.map((action) => {
        if (action.attributes?.hidden) return null
        const isOn = action.state === "on"
        return (
          <option
            key={action.id}
            value={action.id}
            disabled={action.attributes?.disabled}
          >
            {isOn ? `✓ ${action.title}` : action.title}
          </option>
        )
      })}
    </select>
  )
}

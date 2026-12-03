import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the floating tab bar pill itself. */
export const TAB_BAR_HEIGHT = 64;
/** Gap between the pill and the bottom safe area. */
export const TAB_BAR_GAP = 10;

/** Bottom offset of the floating tab bar from the screen edge. */
export function useTabBarBottom(): number {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, 12) + (insets.bottom > 0 ? 0 : TAB_BAR_GAP);
}

/** Padding every scroll view needs so its last row is never hidden behind the tab bar. */
export function useBottomSpace(extra = 24): number {
  return useTabBarBottom() + TAB_BAR_HEIGHT + extra;
}

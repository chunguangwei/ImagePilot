import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLayout } from "./Adaptive";
import { splashLayout } from "./geometry";

export function useSplashLayout() {
  const { width, height, contentMargins: m, fold } = useLayout();
  return splashLayout(
    width + m.marginLeft + m.marginRight,
    height + m.marginTop + m.marginBottom,
    useSafeAreaInsets(),
    m,
    fold
  );
}

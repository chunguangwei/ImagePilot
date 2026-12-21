import {Platform,UIManager,requireNativeComponent} from "react-native";
const nativeView = (name) =>
  UIManager.getViewManagerConfig(name) ? requireNativeComponent(name) : null;
export const Probe = nativeView("IPWindowProbe");
export const Glass = Platform.OS === "ios" && nativeView("IPGlass");

import React, { useContext, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useThemeColors, darkColors } from "../ios/theme";
import { edgeOffsets, panes, sheetBounds } from "./geometry";

import { Probe, Glass } from "./nativeViews";
const Layout = React.createContext({});
export const useLayout = () => useContext(Layout);

function Window({ children }) {
  const colors = useThemeColors();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [metrics, setMetrics] = useState({});
  const [size, setSize] = useState({});
  const width = size.width || win.width,
    height = size.height || win.height;
  const current =
    Math.abs(metrics.width - width) < 2 &&
    Math.abs(metrics.height - height) < 2;
  const { left, right, top, bottom } = edgeOffsets(
    width,
    height,
    current ? metrics.occlusions : null,
    insets
  );
  const innerWidth = width - left - right;
  const innerHeight = height - top - bottom;
  const crease = current && metrics.fold;
  const offset = crease?.vertical ? left : top;
  const fold = crease
    ? panes(innerWidth, innerHeight, {
        ...crease,
        start: crease.start - offset,
        end: crease.end - offset,
      })
    : null;
  const regular =
    current && metrics.regular != null
      ? metrics.regular
      : innerWidth >= 600 && innerHeight >= 480;
  const rail =
    !fold && (regular || (innerWidth >= 540 && innerWidth > innerHeight));
  const value = {
    contentMargins: {
      marginTop: top,
      marginBottom: bottom,
      marginLeft: left,
      marginRight: right,
    },
    width: innerWidth,
    height: innerHeight,
    regular,
    fold,
    sheet: sheetBounds(fold),
    rail,
    railWidth: rail ? 92 : 0,
  };
  return (
    <Layout.Provider value={value}>
      <View
        style={{ flex: 1, backgroundColor: colors.groupedBg }}
        onLayout={(e) => setSize(e.nativeEvent.layout)}
      >
        {Probe && (
          <Probe
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            onGeometry={(e) => setMetrics({ ...e.nativeEvent })}
          />
        )}
        {children}
      </View>
    </Layout.Provider>
  );
}

export function AdaptiveRoot({ children }) {
  return (
    <SafeAreaProvider>
      <Window>{children}</Window>
    </SafeAreaProvider>
  );
}

// Controls are siblings of the visual effect so the material never intercepts touches.
export function GlassBackdrop({ dark }) {
  const c = useThemeColors();
  const night = dark ?? c === darkColors;
  const [solid, setSolid] = useState(true);
  React.useEffect(() => {
    if (Platform.OS !== "ios") return;
    let live = true;
    const sub = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      (value) => {
        live = false;
        setSolid(value);
      }
    );
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((value) => {
        if (live) setSolid(value);
      })
      .catch(() => {});
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  if (Glass && !solid)
    return (
      <Glass
        dark={night}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
    );
  const backgroundColor =
    Platform.OS === "android"
      ? night
        ? "rgba(23,26,34,0.95)"
        : "rgba(250,252,255,0.96)"
      : night
      ? "#191C21"
      : "#FFFFFF";
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor }]}
    />
  );
}

export const shell = StyleSheet.create({
  glass: {
    overflow: "hidden",
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(142,150,164,0.38)",
  },
  readable: { width: "100%", maxWidth: 760, alignSelf: "center" },
  sheet: { width: "100%", maxWidth: 620, alignSelf: "center" },
});

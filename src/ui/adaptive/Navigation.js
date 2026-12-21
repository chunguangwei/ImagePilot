import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useThemeColors } from "../ios/theme";
import { GlassBackdrop, shell, useLayout } from "./Adaptive";

export default function Navigation({ state, descriptors, navigation, insets }) {
  const { rail, fold } = useLayout();
  const c = useThemeColors();

  const side = rail || fold?.vertical;
  const tabs = state.routes.map((route, i) => {
    const focused = state.index === i;
    const { options } = descriptors[route.key];
    const color = focused ? c.readableAccent : c.readableSecondary;
    const label = options.tabBarLabel || options.title || route.name;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: focused }}
        onLongPress={() =>
          navigation.emit({ type: "tabLongPress", target: route.key })
        }
        onPress={() => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented)
            navigation.navigate(route.name, route.params);
        }}
        style={({ pressed }) => [
          styles.item,
          !side && { flex: 1 },
          fold?.vertical && {
            flexDirection: "row",
            justifyContent: "flex-start",
            paddingHorizontal: 16,
            gap: 12,
          },
          {
            backgroundColor: pressed
              ? c.fill
              : focused
              ? c.accentSoft
              : "transparent",
          },
        ]}
      >
        {options.tabBarIcon({ focused, color, size: 24 })}
        <Text
          style={[
            styles.label,
            fold?.vertical && { fontSize: 17, flexShrink: 1 },
            { color },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  });
  if (side)
    return (
      <View
        style={[
          styles.rail,
          {
            left: insets.left + 6,
            ...(fold && {
              width: Math.max(80, fold.first - insets.left - 12),
              maxWidth: 320,
            }),
            top: insets.top + 12,
            bottom: insets.bottom + 12,
          },
        ]}
      >
        <View style={[shell.glass, styles.group, { maxHeight: "100%" }]}>
          <GlassBackdrop />
          <ScrollView showsVerticalScrollIndicator={false}>{tabs}</ScrollView>
        </View>
      </View>
    );
  return (
    <View
      style={[
        styles.dock,
        fold && {
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: fold.second,
          justifyContent: "center",
        },
        {
          paddingBottom: Math.max(6, insets.bottom),
          paddingHorizontal: Math.max(8, insets.left, insets.right),
          backgroundColor: c.groupedBg,
        },
      ]}
    >
      <View style={[shell.glass, styles.group, styles.row]}>
        <GlassBackdrop />
        {tabs}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  dock: { paddingTop: 5, alignItems: "center" },
  group: { padding: 4 },
  row: { width: "100%", maxWidth: 520, flexDirection: "row" },
  rail: { position: "absolute", width: 80, justifyContent: "center" },
  item: {
    minHeight: 56,
    paddingVertical: 5,
    paddingHorizontal: 2,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 24,
  },
  label: { fontSize: 12, fontWeight: "600", textAlign: "center", marginTop: 2 },
});

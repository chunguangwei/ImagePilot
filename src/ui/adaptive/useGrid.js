import React from "react";
import { useWindowDimensions } from "react-native";
import { cellSize, photoColumns } from "./geometry";

// Measure the list itself, not the display. A rail, safe area or pane can consume width.
export function useGrid(padding, gap, dense = false) {
  const { width } = useWindowDimensions();
  const [measured, setMeasured] = React.useState(0);
  const available = measured || width;
  const columns = photoColumns(available, dense);
  const size = cellSize(available, columns, padding, gap);
  const first = React.useRef(0);
  const onViewableItemsChanged = React.useRef(({ viewableItems }) => {
    if (viewableItems.length) first.current = viewableItems[0].index || 0;
  }).current;
  const onLayout = React.useCallback(
    (e) => setMeasured(e.nativeEvent.layout.width),
    []
  );
  function listProps(count) {
    const row = Math.floor(
      Math.min(first.current, Math.max(0, count - 1)) / columns
    );
    return {
      onLayout,
      onViewableItemsChanged,
      numColumns: columns,
      initialScrollIndex: row || undefined,
      getItemLayout: (_, i) => ({
        index: i,
        length: size + gap,
        offset: padding + i * (size + gap),
      }),
    };
  }
  return { columns, size, listProps };
}

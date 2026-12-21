// UIKit can report a full-height side strip starting at y=0 in landscape.
// Only reserve the nearest edge and subtract the inset already applied by SafeAreaView.
export function edgeOffsets(width, height, regions, insets) {
  const offsets = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const { x, y, width: w, height: h } of regions || []) {
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
    const depths = {
      left: x + w,
      right: width - x,
      top: y + h,
      bottom: height - y,
    };
    const edge = Object.keys(depths).sort((a, b) => depths[a] - depths[b])[0];
    const extent = edge === "left" || edge === "right" ? width : height;
    const depth = depths[edge];
    if (depth > extent / 3 || depth > 120) continue;
    offsets[edge] = Math.max(offsets[edge], depth - insets[edge]);
  }
  return offsets;
}

// All inputs are in host-view points/dp, including the native fold bounds.
export function panes(width, height, fold) {
  if (!fold || !Number.isFinite(fold.start) || !Number.isFinite(fold.end))
    return null;
  const extent = fold.vertical ? width : height;
  const first = Math.floor(fold.start) - 6;
  const last = Math.ceil(fold.end) + 6;
  if (
    fold.end < fold.start ||
    first < 120 ||
    extent - last < 120 ||
    first >= last
  )
    return null;
  return {
    vertical: fold.vertical,
    first,
    gap: last - first,
    second: extent - last,
  };
}

export function photoColumns(width, dense = false) {
  const target = dense ? 96 : 124;
  const minimum = width < 320 ? 2 : dense ? 4 : 3;
  return Math.min(12, Math.max(minimum, Math.round(width / target)));
}

export function cellSize(width, columns, padding, gap) {
  return Math.max(
    1,
    Math.floor(((width - 2 * padding - gap * (columns - 1)) * 100) / columns) /
      100
  );
}

export function fitCanvas(width, height, image) {
  if (!image) return null;
  const scale = Math.min(
    Math.max(1, width) / image.w,
    Math.max(1, height) / image.h
  );
  return {
    w: Math.max(1, Math.round(image.w * scale)),
    h: Math.max(1, Math.round(image.h * scale)),
  };
}

// React Native Modal uses a separate window and does not inherit stack margins.
export function sheetBounds(fold) {
  if (!fold) return null;
  return fold.vertical
    ? { alignSelf: "flex-end", width: Math.min(620, fold.second) }
    : { maxHeight: fold.second };
}

// Keep the splash artwork centred on the display, even with a one-sided notch.
export function splashLayout(width, height, insets, margins, fold) {
  const side = Math.max(
    insets.left + margins.marginLeft,
    insets.right + margins.marginRight
  );
  const top = insets.top + margins.marginTop;
  const bottom = insets.bottom + margins.marginBottom;
  const w = fold?.vertical ? fold.first + margins.marginLeft : width;
  const h = fold && !fold.vertical ? fold.first + margins.marginTop : height;
  const available = Math.max(0, h - top - bottom);
  const compact = available < 440;
  const size = Math.max(
    48,
    Math.min(188, w - 2 * side - 32, Math.floor(available * 0.45))
  );
  return {
    compact,
    size,
    frame: {
      width: w,
      height: h,
      paddingTop: top,
      paddingBottom: bottom,
      paddingHorizontal: side,
    },
    skip: { top: top + 8, right: side + 16 },
    badge: { bottom: bottom + 12, left: side + 16 },
  };
}

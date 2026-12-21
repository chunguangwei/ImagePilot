import {
  splashLayout,
  edgeOffsets,
  sheetBounds,
  panes,
  photoColumns,
  cellSize,
  fitCanvas,
} from "../geometry";

test("an off-centre physical hinge keeps both panes outside its full occlusion", () => {
  expect(panes(850, 680, { vertical: true, start: 365, end: 390 })).toEqual({
    vertical: true,
    first: 359,
    gap: 37,
    second: 454,
  });
});
test("a horizontal crease with no physical width still separates the controls from the image", () => {
  expect(panes(680, 800, { vertical: false, start: 380, end: 380 })).toEqual({
    vertical: false,
    first: 374,
    gap: 12,
    second: 414,
  });
});
test("ignore absent, stale or off-window folds", () => {
  for (const f of [
    null,
    { vertical: true, start: 500, end: 510 },
    { vertical: true, start: 180, end: 165 },
    { vertical: false, start: NaN, end: 45 },
  ])
    expect(panes(360, 650, f)).toBeNull();
});
test("grids fit their pane at each size and keep compact phone density", () => {
  expect(photoColumns(390)).toBe(3);
  expect(photoColumns(390, true)).toBe(4);
  expect(photoColumns(840)).toBeGreaterThan(4);
  for (const width of [255, 320, 375, 390, 512, 600, 744, 834, 1024, 1366]) {
    const count = photoColumns(width),
      cell = cellSize(width, count, 8, 2);
    expect(cell * count + 16 + 2 * (count - 1)).toBeLessThanOrEqual(
      width + 0.001
    );
    expect(cell).toBeGreaterThanOrEqual(90);
  }
});
test("canvas preserves portrait proportions through landscape and narrow layouts", () => {
  expect(fitCanvas(800, 400, { w: 600, h: 1200 })).toEqual({ w: 200, h: 400 });
  expect(fitCanvas(155, 700, { w: 600, h: 1200 })).toEqual({ w: 155, h: 310 });
  expect(fitCanvas(320, -40, { w: 600, h: 1200 }).h).toBeGreaterThan(0);
});

test("modal actions stay in the trailing pane and respect the reading width", () => {
  expect(sheetBounds(null)).toBeNull();
  expect(sheetBounds({ vertical: true, second: 340 })).toEqual({
    alignSelf: "flex-end",
    width: 340,
  });
  expect(sheetBounds({ vertical: true, second: 740 }).width).toBe(620);
  expect(sheetBounds({ vertical: false, second: 313 })).toEqual({
    maxHeight: 313,
  });
});

const zero = { left: 0, right: 0, top: 0, bottom: 0 };
test.each([
  ["left", 0],
  ["right", 797],
])("844×390 landscape %s notch never removes page height", (edge, x) => {
  const strip = { x, y: 0, width: 47, height: 390 };
  const stale = { ...zero, top: 47, bottom: 34 };
  expect(edgeOffsets(844, 390, [strip], stale)).toEqual({
    ...zero,
    [edge]: 47,
  });
  expect(
    edgeOffsets(844, 390, [strip], { ...zero, left: 47, right: 47 })
  ).toEqual(zero);
});
test("portrait and tablet occlusions only add space beyond existing insets", () => {
  expect(
    edgeOffsets(390, 844, [{ x: 0, y: 0, width: 390, height: 47 }], {
      ...zero,
      top: 47,
    })
  ).toEqual(zero);
  expect(
    edgeOffsets(1024, 768, [{ x: 493, y: 9, width: 38, height: 35 }], {
      ...zero,
      top: 24,
    })
  ).toEqual({ ...zero, top: 20 });
  expect(
    edgeOffsets(844, 390, [{ x: 0, y: 0, width: 844, height: 390 }], zero)
  ).toEqual(zero);
  expect(edgeOffsets(720, 360, null, zero)).toEqual(zero);
});

const margins = {
  marginLeft: 0,
  marginRight: 0,
  marginTop: 0,
  marginBottom: 0,
};
test.each(["marginLeft", "marginRight"])(
  "splash stays centred with a %s notch",
  (side) => {
    const layout = splashLayout(
      844,
      390,
      { ...zero, top: 47, bottom: 34 },
      { ...margins, [side]: 47 },
      null
    );
    expect(layout.frame.width).toBe(844);
    expect(layout.frame.paddingHorizontal).toBe(47);
    expect(layout.skip.right).toBeGreaterThan(47);
    expect(layout.size + 14 + 64).toBeLessThan(390 - 47 - 34);
  }
);
test("splash adapts to portrait, horizontal hinge and narrow open pane", () => {
  expect(splashLayout(390, 844, zero, margins, null).size).toBe(188);
  expect(
    splashLayout(850, 680, zero, margins, { vertical: true, first: 320 }).frame
      .width
  ).toBe(320);
  expect(
    splashLayout(680, 850, zero, margins, { vertical: false, first: 394 })
      .compact
  ).toBe(true);
});

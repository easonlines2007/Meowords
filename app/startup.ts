// iOS selects the launch image before the page can paint. Match the first
// frame of .launchPaper, while the animated badge is still transparent.
const screens = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [402, 874, 3],
  [420, 912, 3],
  [440, 956, 3]
];

export const themes = [
  { scheme: "light", color: "#f7eddc" },
  { scheme: "dark", color: "#30221d" }
];

export const startupImages = screens.flatMap(([width, height, scale]) =>
  themes.map(({ scheme }) => ({
    url: `/startup/${scheme}-${width * scale}x${height * scale}.png`,
    media: [
      `(device-width: ${width}px)`,
      `(device-height: ${height}px)`,
      `(-webkit-device-pixel-ratio: ${scale})`,
      "(orientation: portrait)",
      `(prefers-color-scheme: ${scheme})`
    ].join(" and ")
  }))
);

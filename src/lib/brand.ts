/** Logo-kit accents, November 30, 2026. Ink shades stay darker so small text clears 4.5:1 on white. */
export const BRAND = {
  navy: "#031A36",
  blue: "#087BE8",
  blueLight: "#DBEAFF",
  gray: "#6B7280",
  soft: "#F1F5F9",
  white: "#FFFFFF",
  /** Cool gray darkened just enough for 4.5:1 on Soft Gray. */
  grayInk: "#69707D",
  check: "#54A345",
  operate: "#159DAF",
  archive: "#D99A32",
  reach: "#8250B5",
  /** Small-text shades. The kit green, amber, and teal fail 4.5:1 on white. */
  checkInk: "#13853F",
  operateInk: "#107A88",
  archiveInk: "#BD5704",
  reachInk: "#8250B5",
} as const;

export type BrandProduct = "intelligent" | "check" | "operate" | "archive" | "reach";

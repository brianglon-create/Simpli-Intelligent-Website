/** Logo-kit accents, November 30, 2026. Ink shades stay darker so small text clears 4.5:1 on white. */
export const BRAND = {
  navy: "#0B1B3A",
  blue: "#2F6FE4",
  blueLight: "#DBEAFF",
  gray: "#6B7280",
  soft: "#F1F5F9",
  white: "#FFFFFF",
  /** Cool gray darkened just enough for 4.5:1 on Soft Gray. */
  grayInk: "#69707D",
  check: "#3E9F47",
  operate: "#6366F1",
  archive: "#E29A2D",
  reach: "#06B6D4",
  /** Small-text shades. Bright green, orange, and teal fail AA on white. */
  checkInk: "#13853F",
  operateInk: "#4F46E5",
  archiveInk: "#BD5704",
  reachInk: "#047F94",
} as const;

export type BrandProduct = "intelligent" | "check" | "operate" | "archive" | "reach";

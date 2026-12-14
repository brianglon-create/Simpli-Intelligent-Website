import { ogImage, ogSize } from "@/lib/og-card";

export const alt = "Simpli Reach. Grow Your Business. Not Your Workload. Coming soon.";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage(
    "Simpli Reach: Grow Your Business. Not Your Workload.",
    "Marketing and growth for small businesses. Coming soon from Simpli Intelligent.",
  );
}

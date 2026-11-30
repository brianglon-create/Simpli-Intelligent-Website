import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const ogSize = { width: 1200, height: 630 };

const lockup = readFileSync(
  path.join(process.cwd(), "public/brand/simpli-intelligent-lockup-dark.png"),
);
const lockupSrc = `data:image/png;base64,${lockup.toString("base64")}`;

export function ogImage(title: string, subtitle: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: BRAND.navy,
          color: BRAND.white,
          fontFamily: "sans-serif",
        }}
      >
        {/* Satori renders this card. next/image is not available here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={lockupSrc}
          alt="Simpli Intelligent"
          width={420}
          height={150}
          style={{ marginBottom: 36 }}
        />
        <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.15, maxWidth: 980 }}>{title}</div>
        <div
          style={{
            marginTop: 24,
            fontSize: 26,
            color: BRAND.blueLight,
            maxWidth: 860,
            lineHeight: 1.4,
          }}
        >
          {subtitle}
        </div>
      </div>
    ),
    ogSize,
  );
}

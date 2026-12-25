import { ImageResponse } from "next/og";
import { Mark } from "@/lib/mark";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Tummala Gold: 30 years of gold and what moves it";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 90, background: "#100f0d", color: "#f1eee8" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Mark size={120} id="og" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 76, fontWeight: 600, letterSpacing: -2 }}>Tummala Gold</div>
            <div style={{ fontSize: 26, letterSpacing: 5, color: "#d9a21b" }}>GOLD PRICE REPORT</div>
          </div>
        </div>
        <div style={{ marginTop: 56, fontSize: 40, lineHeight: 1.3, color: "#a8a399" }}>Live gold price, 30 years of history and the 20 factors that move it.</div>
      </div>
    ),
    size,
  );
}

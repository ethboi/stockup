import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { TAGLINE } from "@/lib/seo";

export const alt = "PopChing: watch the clip, buy the stock";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** What a shared PopChing link shows: the mark, the name and the line under it, on white with a strip of foil. */
export default async function Image() {
  const mark = await readFile(join(process.cwd(), "src/app/icon.png"));
  const src = `data:image/png;base64,${mark.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 90px",
          position: "relative",
          background: "#ffffff",
          color: "#111114",
          fontFamily: "sans-serif",
        }}
      >
        <img src={src} width={280} height={280} alt="" />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 64 }}>
          <div style={{ display: "flex", fontSize: 118, fontWeight: 800, letterSpacing: -5, lineHeight: 1 }}>PopChing</div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 46, color: "#3a3a44" }}>{TAGLINE}</div>
          <div style={{ display: "flex", marginTop: 34, fontSize: 28, color: "#8a8a93" }}>
            Short videos about stocks, on Base
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 26,
            background: "linear-gradient(90deg, #ff9ad5, #9ae8ff 38%, #fff59a 62%, #b39aff)",
          }}
        />
      </div>
    ),
    size
  );
}

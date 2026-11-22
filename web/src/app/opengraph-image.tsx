import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { TAGLINE } from "@/lib/seo";

export const alt = "PopChing: watch the clip, buy the stock";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** What a shared PopChing link shows: the lucky cat, the name and the line under it. */
export default async function Image() {
  const cat = await readFile(join(process.cwd(), "src/app/icon.png"));
  const src = `data:image/png;base64,${cat.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 90px",
          background: "linear-gradient(135deg, #040a22 0%, #0a1f6b 55%, #0052ff 130%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <img src={src} width={300} height={300} alt="" style={{ borderRadius: 64 }} />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 64 }}>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 700, letterSpacing: -3, lineHeight: 1 }}>PopChing</div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 46, color: "#cfe0ff" }}>{TAGLINE}</div>
          <div style={{ display: "flex", marginTop: 34, fontSize: 28, color: "#8fb0ff" }}>
            Short videos about stocks, on Base
          </div>
        </div>
      </div>
    ),
    size
  );
}

/* eslint-disable @next/next/no-img-element */
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The picture a shared PopChing link shows: a clip held up like a collectible
 * card on the app's holo foil, and beside it what the link is about in big
 * type (a stock and how it has moved since the call, or a creator's record).
 *
 * Drawn by next/og, which knows only part of CSS: every box with more than one
 * child is a flex box, and the foil is a picture (holo.jpg) because conic
 * gradients are not drawn.
 */

export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#111114";
const DOWN = "#c2183a";
const HOLO_FLAT = "linear-gradient(100deg, #ff9ad5, #9ae8ff 38%, #fff59a 62%, #b39aff)";

const root = process.cwd();
const assets = Promise.all([
  readFile(join(root, "src/og/fonts/Onest-600.ttf")),
  readFile(join(root, "src/og/fonts/Onest-800.ttf")),
  readFile(join(root, "src/og/holo.jpg")),
  readFile(join(root, "src/app/icon.png")),
]);

export type CardProps = {
  /** A still of the clip, as an absolute address or a data URI. Without one the card shows the stock's logo. */
  photo?: string;
  /** The stock's logo, beside the headline and in place of a missing still. */
  logo?: string;
  /** Under the picture on the card: the creator's name. */
  name: string;
  /** The pill beside the name: "Holds $100+", "Sold", "3 calls". */
  badge?: string;
  /** An example creator's clip, made with AI: the card says so. */
  example?: boolean;
  /** The headline: a ticker, or a creator's name. */
  title: string;
  /** The big number: "+0.76%", "−0.38%", "$67.60". */
  big: string;
  tone: "up" | "down" | "flat";
  /** The line under the big number. */
  under: string;
  quote?: string;
  /** What the button says. */
  button: string;
  /** The PopChing mark and name beside the button. Off when the headline is already PopChing. */
  brand?: boolean;
};

const clamp = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** The PopChing mark, for a card whose headline is PopChing itself. */
export async function markUri(): Promise<string> {
  const icon = (await assets)[3];
  return `data:image/png;base64,${icon.toString("base64")}`;
}

export async function holoCard(p: CardProps, headers?: Record<string, string>): Promise<ImageResponse> {
  const [regular, heavy, holo, icon] = await assets;
  const foil = `data:image/jpeg;base64,${holo.toString("base64")}`;
  const mark = `data:image/png;base64,${icon.toString("base64")}`;
  // A number fills the space; words (the site's own card) wrap onto two lines.
  const words = p.big.length > 12;
  const bigSize = words ? 70 : p.big.length <= 7 ? 128 : p.big.length <= 9 ? 104 : 84;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Onest", color: INK }}>
        <img src={foil} width={1200} height={630} alt="" style={{ position: "absolute", left: 0, top: 0 }} />

        {/* The card, tilted. */}
        <div
          style={{
            position: "absolute",
            left: 80,
            top: 50,
            width: 360,
            height: 530,
            borderRadius: 28,
            background: INK,
            padding: 14,
            display: "flex",
            flexDirection: "column",
            transform: "rotate(-5deg)",
            boxShadow: "0 30px 60px rgba(60,20,120,0.35)",
          }}
        >
          {p.photo ? (
            <img src={p.photo} width={332} height={410} alt="" style={{ borderRadius: 18, objectFit: "cover", objectPosition: "50% 20%" }} />
          ) : (
            <div
              style={{
                width: 332,
                height: 410,
                borderRadius: 18,
                background: "#24242a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {p.logo ? <img src={p.logo} width={150} height={150} alt="" style={{ borderRadius: 34 }} /> : null}
            </div>
          )}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "18px 8px 0",
              color: "#fff",
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            <div style={{ display: "flex" }}>{clamp(p.name, 14)}</div>
            {p.badge ? (
              <div
                style={{
                  display: "flex",
                  fontSize: 18,
                  fontWeight: 600,
                  padding: "6px 12px",
                  borderRadius: 999,
                  color: INK,
                  backgroundImage: HOLO_FLAT,
                }}
              >
                {p.badge}
              </div>
            ) : null}
          </div>
          {p.example ? (
            <div
              style={{
                position: "absolute",
                left: 28,
                top: 28,
                display: "flex",
                padding: "8px 14px",
                borderRadius: 10,
                background: "rgba(0,0,0,0.6)",
                color: "#fff",
                fontSize: 17,
                fontWeight: 600,
              }}
            >
              Example clip, made with AI
            </div>
          ) : null}
        </div>

        {/* What the link is about. */}
        <div
          style={{
            position: "absolute",
            left: 520,
            right: 70,
            top: 64,
            bottom: 60,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            {p.logo && p.photo ? (
              <img src={p.logo} width={74} height={74} alt="" style={{ borderRadius: 18, marginRight: 18, background: "#fff" }} />
            ) : null}
            <div style={{ display: "flex", fontSize: 64, fontWeight: 800, letterSpacing: -2 }}>{clamp(p.title, 16)}</div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: bigSize,
              fontWeight: 800,
              letterSpacing: words ? -2 : -5,
              lineHeight: words ? 1.06 : 1,
              marginTop: 24,
              color: p.tone === "down" ? DOWN : INK,
            }}
          >
            {p.big}
          </div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 600, opacity: 0.7, marginTop: 8 }}>{clamp(p.under, 48)}</div>
          {p.quote ? (
            <div style={{ display: "flex", fontSize: 30, fontWeight: 600, lineHeight: 1.25, marginTop: "auto" }}>
              {`“${clamp(p.quote, 84)}”`}
            </div>
          ) : (
            <div style={{ display: "flex", marginTop: "auto" }} />
          )}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 24 }}>
            {p.brand === false ? (
              <div style={{ display: "flex" }} />
            ) : (
              <div style={{ display: "flex", alignItems: "center", fontSize: 30, fontWeight: 800 }}>
                <img src={mark} width={52} height={52} alt="" style={{ borderRadius: 14, marginRight: 14 }} />
                PopChing
              </div>
            )}
            <div
              style={{
                display: "flex",
                padding: "16px 26px",
                borderRadius: 16,
                background: INK,
                color: "#fff",
                fontSize: 26,
                fontWeight: 800,
              }}
            >
              {clamp(p.button, 30)}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Onest", data: regular, weight: 600, style: "normal" },
        { name: "Onest", data: heavy, weight: 800, style: "normal" },
      ],
      headers,
    },
  );
}

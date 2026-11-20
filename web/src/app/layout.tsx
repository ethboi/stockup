import type { Metadata, Viewport } from "next";
import { Dela_Gothic_One, DotGothic16, M_PLUS_2, Shippori_Mincho_B1 } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import "./globals.css";
import "./feed.css";

// One family for everything on screen, drawn for Latin and Japanese together
// so the two scripts sit at the same weight on a line.
const ui = M_PLUS_2({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
// A brush-cut serif, used only where a character is a mark: the seals, the
// logo, 買 on the buy button and 売 on a closed call.
const seal = Shippori_Mincho_B1({ weight: "800", subsets: ["latin"], variable: "--font-seal", display: "swap" });

// Heavy poster lettering, for the few things that should hit: a ticker set
// large, a page's title, the sound effect of a move.
const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--font-display", display: "swap" });
// Lamp lettering, for the tape that runs across a market board.
const led = DotGothic16({ weight: "400", subsets: ["latin"], variable: "--font-led", display: "swap" });

export const metadata: Metadata = {
  title: "Stock Up",
  description:
    "Short videos about stocks, from people who hold what they talk about. Buy $5 of the stock on Base through their link.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${ui.variable} ${seal.variable} ${display.variable} ${led.variable}`}>
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}

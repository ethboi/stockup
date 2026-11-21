import type { Metadata, Viewport } from "next";
import { Outfit, Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";
import "./feed.css";

// The app's lettering: a round, even sans that holds up at every size, from a
// price set large to a label under an icon.
const ui = Outfit({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
// Its Japanese partner, with the same round stroke ends, so it reads as tube
// lettering when it glows. Used for the logo and for the app in Japanese.
const jp = Zen_Maru_Gothic({
  weight: ["500", "700", "900"],
  subsets: ["latin"],
  variable: "--font-jp",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Stock Up",
  description:
    "Short videos about stocks, from people who hold what they talk about. Buy $5 of the stock on Base through their link.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#07070d",
};

/**
 * Two things live under this layout: the app, in its phone-width frame (see
 * (app)/layout), and the home page, which is an ordinary page that scrolls
 * (see (site)/layout).
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${ui.variable} ${jp.variable}`}>
      <body>{children}</body>
    </html>
  );
}

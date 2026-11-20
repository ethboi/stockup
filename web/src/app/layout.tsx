import type { Metadata, Viewport } from "next";
import { M_PLUS_2, Shippori_Mincho_B1 } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import "./globals.css";

// One family for everything on screen, drawn for Latin and Japanese together
// so the two scripts sit at the same weight on a line.
const ui = M_PLUS_2({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
// A brush-cut serif, used only where a character is a mark: the seals, the
// logo, 買 on the buy button and 売 on a closed call.
const seal = Shippori_Mincho_B1({ weight: "800", subsets: ["latin"], variable: "--font-seal", display: "swap" });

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
    <html lang="en" className={`${ui.variable} ${seal.variable}`}>
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Geist, Noto_Sans_JP } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import "./feed.css";

// The app's lettering: a plain, tight sans that holds up at every size, from a
// price set large to a label under an icon.
const ui = Geist({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
// Its partner for the app in Japanese.
const jp = Noto_Sans_JP({
  weight: ["500", "700"],
  subsets: ["latin"],
  variable: "--font-jp",
  display: "swap",
  preload: false,
});

// Google Analytics loads only when NEXT_PUBLIC_GA_ID holds a measurement ID (G-...), which is
// set for the hosted site in Vercel. Local builds leave it out. It counts page visits only.
const GA_ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "") ? process.env.NEXT_PUBLIC_GA_ID : undefined;

export const metadata: Metadata = {
  title: "PopChing",
  description:
    "Short videos about stocks, from people who hold what they talk about. Buy $5 of the stock on Base through their link.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#040a22",
};

/**
 * Two things live under this layout: the app, in its phone-width frame (see
 * (app)/layout), and the home page, which is an ordinary page that scrolls
 * (see (site)/layout).
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${ui.variable} ${jp.variable}`}>
      <body>
        {children}
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}

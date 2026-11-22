import type { Metadata, Viewport } from "next";
import { Noto_Sans_JP, Onest } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { APP, DESCRIPTION } from "@/lib/seo";
import "./globals.css";
import "./feed.css";

// The app's lettering: a friendly, rounded grotesque that stays clear small,
// under an icon, and has some character set large, on a price.
const ui = Onest({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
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

// Vercel's own visit counter is served by Vercel, so it is left out anywhere else.
const ON_VERCEL = Boolean(process.env.VERCEL);

export const metadata: Metadata = {
  metadataBase: new URL(APP),
  title: "PopChing",
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "PopChing", title: "PopChing", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "PopChing", description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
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
        {ON_VERCEL && <Analytics />}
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

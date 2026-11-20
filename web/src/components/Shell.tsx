"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { useMounted } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { nameOf } from "@/lib/names";

/** The phone-width frame every screen sits in: top bar, content, tabs. */
export function Shell({ children }: { children: ReactNode }) {
  const { lang, setLang, t } = useLang();
  const pathname = usePathname();
  const account = useAccount();
  // The wallet reconnects in the browser only, so the server render and the
  // first client render both show it as not connected.
  const mounted = useMounted();
  const address = mounted ? account.address : undefined;
  const [walletOpen, setWalletOpen] = useState(false);

  const onFeed = pathname === "/" || pathname.startsWith("/c/") || pathname.startsWith("/s/");

  return (
    <div className="stage">
      <div className="stage-rail" aria-hidden="true">
        ストックアップ
      </div>

      <div className="app">
        <header className="bar">
          <Link href="/" className="logo" aria-label="Stock Up">
            <span className="logo-mark" aria-hidden="true">
              株
            </span>
            STOCK UP
          </Link>
          <div className="bar-right">
            <div className="lang" role="group" aria-label="Language">
              <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
                EN
              </button>
              <button type="button" aria-pressed={lang === "ja"} onClick={() => setLang("ja")}>
                日本語
              </button>
            </div>
            <button type="button" className="wallet" data-on={!!address} onClick={() => setWalletOpen(true)}>
              {address ? nameOf(address) : t("connect")}
            </button>
          </div>
        </header>

        <main className="main">
          {children}
          {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
        </main>

        <nav className="tabs">
          <Link href="/" aria-current={onFeed ? "page" : undefined}>
            {t("feed")}
          </Link>
          <Link href="/new" aria-current={pathname === "/new" ? "page" : undefined}>
            {t("post")}
          </Link>
          <Link href="/me" aria-current={pathname === "/me" ? "page" : undefined}>
            {t("mine")}
          </Link>
        </nav>
      </div>

      <aside className="stage-note">
        <h1>{lang === "ja" ? "持っている人だけが、すすめられる。" : "Stock tips from people who hold the stock."}</h1>
        <p>
          {lang === "ja"
            ? "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却すればリンクは終了。Base上の本物の株式トークンを$5から。"
            : "A creator's link only works while their own wallet holds the stock. If they sell, the link closes. Real stock tokens on Base, from $5."}
        </p>
      </aside>
    </div>
  );
}

/** Lists the wallets a visitor can connect, or the one they are using. */
export function WalletSheet({ onClose }: { onClose: () => void }) {
  const { t } = useLang();
  const { address, connector } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2 className="sheet-title">{address ? nameOf(address) : t("chooseWallet")}</h2>
          <button type="button" className="x" onClick={onClose} aria-label={t("done")}>
            ×
          </button>
        </div>

        {error && <p className="alert">{t("rejected")}</p>}

        <div className="stack">
          {connectors
            .filter((c) => c.id !== connector?.id)
            .map((c) => (
              <button
                key={c.uid}
                type="button"
                className="btn"
                disabled={isPending}
                onClick={() => connect({ connector: c }, { onSuccess: onClose })}
              >
                {c.name}
              </button>
            ))}
          {address && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                disconnect();
                onClose();
              }}
            >
              {t("disconnect")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

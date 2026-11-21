"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { homeLink } from "@/lib/hosts";
import { APP_NAME, APP_SIGN } from "@/lib/brand";
import { useMounted } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { setKaChing, useKaChing } from "@/lib/kaching";
import { nameOf } from "@/lib/names";
import { Avatar } from "./Avatar";
import { STEP_EVENT } from "./FeedView";
import { CloseIcon, DownIcon, HoldingsIcon, HomeIcon, PlusIcon, UpIcon } from "./icons";
import { LogoMark } from "./Logo";

/** The phone-width frame every screen sits in: top bar, content, tabs. */
export function Shell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const pathname = usePathname();
  const account = useAccount();
  // The wallet reconnects in the browser only, so the server render and the
  // first client render both show it as not connected.
  const mounted = useMounted();
  const address = mounted ? account.address : undefined;
  const [walletOpen, setWalletOpen] = useState(false);

  const onFeed = pathname === "/" || pathname.startsWith("/c/") || pathname.startsWith("/s/");
  const step = (by: number) => window.dispatchEvent(new CustomEvent(STEP_EVENT, { detail: by }));

  return (
    <div className="stage">
      {/* The name down the side of a wide screen, lit like a sign on a building. */}
      <div className="stage-side stage-name" data-upright="true" aria-hidden="true">
        {APP_SIGN}
      </div>

      <div className="app">
        <main className="main" data-feed={onFeed}>
          <header className="bar" data-over={onFeed}>
            <Link href="/" className="logo" aria-label={APP_NAME}>
              <LogoMark />
              <span className="logo-word">{APP_NAME}</span>
            </Link>
            {/* A connected wallet shows as its picture, the way it will on a clip. */}
            <button type="button" className="wallet" data-on={!!address} onClick={() => setWalletOpen(true)}>
              {address ? (
                <>
                  <Avatar address={address} />
                  <span className="wallet-name">{nameOf(address)}</span>
                </>
              ) : (
                t("connect")
              )}
            </button>
          </header>

          {children}
          {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
        </main>

        <nav className="tabs" data-feed={onFeed}>
          <Link href="/" aria-current={onFeed ? "page" : undefined}>
            <HomeIcon />
            {t("feed")}
          </Link>
          <Link href="/new" aria-current={pathname === "/new" ? "page" : undefined} aria-label={t("post")}>
            <span className="tab-plus">
              <PlusIcon />
            </span>
          </Link>
          <Link href="/me" aria-current={pathname === "/me" ? "page" : undefined}>
            <HoldingsIcon />
            {t("mine")}
          </Link>
        </nav>
      </div>

      {onFeed && (
        <div className="steps">
          <button type="button" onClick={() => step(-1)} aria-label={t("prevClip")}>
            <UpIcon />
          </button>
          <button type="button" onClick={() => step(1)} aria-label={t("nextClip")}>
            <DownIcon />
          </button>
        </div>
      )}

      <aside className="stage-side stage-note">
        <h1>{t("pitchTitle")}</h1>
        <p>{t("pitchBody")}</p>
        <a className="stage-about" href={homeLink}>
          {t("about")}
        </a>
        <p className="stage-hack">{t("hackathon")}</p>
      </aside>
    </div>
  );
}

/** The wallet a visitor is using or can connect, and the language of the app. */
export function WalletSheet({ onClose }: { onClose: () => void }) {
  const { lang, setLang, t } = useLang();
  const { address, connector } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const kaChing = useKaChing();

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2 className="sheet-title">{address ? nameOf(address) : t("chooseWallet")}</h2>
          <button type="button" className="x" onClick={onClose} aria-label={t("done")}>
            <CloseIcon />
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

        <div className="setting">
          <span>{t("language")}</span>
          <div className="lang" role="group" aria-label={t("language")}>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              English
            </button>
            <button type="button" lang="ja" aria-pressed={lang === "ja"} onClick={() => setLang("ja")}>
              日本語
            </button>
          </div>
        </div>

        <div className="setting">
          <span>{t("buySound")}</span>
          <div className="lang" role="group" aria-label={t("buySound")}>
            <button type="button" aria-pressed={kaChing} onClick={() => setKaChing(true)}>
              {t("on")}
            </button>
            <button type="button" aria-pressed={!kaChing} onClick={() => setKaChing(false)}>
              {t("off")}
            </button>
          </div>
        </div>

        <a className="sheet-about" href={homeLink}>
          {t("about")}
        </a>
        <p className="fine">{t("hackathon")}</p>
      </div>
    </div>
  );
}

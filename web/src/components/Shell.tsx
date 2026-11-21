"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAccount, useConfig, useDisconnect } from "wagmi";
import { homeLink } from "@/lib/hosts";
import { APP_NAME } from "@/lib/brand";
import { IS_PRETEND, IS_TESTNET, SOON } from "@/lib/chain";
import { usd } from "@/lib/format";
import { clearFunding, getTestFunds, useFunding } from "@/lib/funds";
import { useMounted } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { setKaChing, useKaChing } from "@/lib/kaching";
import { nameOf } from "@/lib/names";
import { GUEST_ID } from "@/lib/wagmi";
import { useWallets } from "@/lib/wallets";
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
  const isGuest = account.connector?.id === GUEST_ID;
  const [walletOpen, setWalletOpen] = useState(false);

  const onFeed = pathname === "/" || pathname.startsWith("/c/") || pathname.startsWith("/s/");
  const step = (by: number) => window.dispatchEvent(new CustomEvent(STEP_EVENT, { detail: by }));

  return (
    <div className="stage">
      {/* On a wide screen the lucky cat stands beside the phone. */}
      <div className="stage-side stage-cat" aria-hidden="true" />

      <div className="app">
        <main className="main" data-feed={onFeed}>
          <header className="bar" data-over={onFeed}>
            <Link href="/" className="logo" aria-label={APP_NAME}>
              <LogoMark />
              <span className="logo-word">{APP_NAME}</span>
            </Link>
            {/* A connected wallet shows as its picture, the way it will on a clip. */}
{/* There is nothing a wallet can do until the contracts are up. */}
            {!SOON && (
                          <button type="button" className="wallet" data-on={!!address} onClick={() => setWalletOpen(true)}>
                {address ? (
                  <>
                    <Avatar address={address} />
                    <span className="wallet-name">{isGuest ? t("guestName") : nameOf(address)}</span>
                  </>
                ) : (
                  t("connect")
                )}
              </button>
            )}
          </header>

          {IS_TESTNET && !SOON && <TestFunds />}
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
        <p>{IS_PRETEND ? t("pitchBodyTest") : t("pitchBody")}</p>
        <a className="stage-about" href={homeLink}>
          {t("about")}
        </a>
        <p className="stage-hack">{t("hackathon")}</p>
      </aside>
    </div>
  );
}

/**
 * On the public test network a wallet needs gas and test dollars before it
 * can buy anything. This asks for them as soon as a wallet connects, and
 * says so in a line under the top bar.
 */
function TestFunds() {
  const { t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const { address } = useAccount();
  const funding = useFunding();

  useEffect(() => {
    if (!address) return;
    let live = true;
    getTestFunds(config, address).then((funded) => {
      // Every balance on screen is out of date once the funds land.
      if (funded && live) queryClient.invalidateQueries();
    });
    return () => {
      live = false;
    };
  }, [address, config, queryClient]);

  // The line clears itself a few seconds after the funds arrive or fail.
  useEffect(() => {
    if (funding.state !== "funded" && funding.state !== "failed") return;
    const timer = setTimeout(clearFunding, 4500);
    return () => clearTimeout(timer);
  }, [funding.state]);

  if (funding.state === "idle") return null;
  return (
    <p className="toast" role="status" data-bad={funding.state === "failed"}>
      {funding.state === "asking"
        ? t("gettingFunds")
        : funding.state === "funded"
          ? funding.dollars
            ? t("gotFunds", { usd: usd(funding.dollars) })
            : t("gettingFunds")
          : t("fundsFailed")}
    </p>
  );
}

/** The wallet a visitor is using or can connect, and the language of the app. */
export function WalletSheet({ onClose }: { onClose: () => void }) {
  const { lang, setLang, t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const { address, connector } = useAccount();
  const { choices, open, isPending, error } = useWallets();
  const { disconnect } = useDisconnect();
  const kaChing = useKaChing();
  const funding = useFunding();
  const isGuest = connector?.id === GUEST_ID;

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2 className="sheet-title">
            {address ? (isGuest ? t("guestName") : nameOf(address)) : t("chooseWallet")}
          </h2>
          <button type="button" className="x" onClick={onClose} aria-label={t("done")}>
            <CloseIcon />
          </button>
        </div>

        {error && <p className="alert">{t("rejected")}</p>}
        {IS_PRETEND && <p className="note">{t("testNote")}</p>}

        <div className="stack">
          {address && IS_TESTNET && (
            <button
              type="button"
              className="btn btn-main"
              disabled={funding.state === "asking"}
              onClick={async () => {
                if (await getTestFunds(config, address)) queryClient.invalidateQueries();
              }}
            >
              {funding.state === "asking" ? t("gettingFunds") : t("getFunds")}
            </button>
          )}
          {choices
            .filter((c) => c.connector.id !== connector?.id)
            .map((c) => (
              <button
                key={c.connector.uid}
                type="button"
                className={c.main && !address ? "btn btn-main" : "btn"}
                disabled={isPending}
                onClick={() => open(c.connector, onClose)}
              >
                {c.label}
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
        {isGuest && <p className="fine">{t("guestNote")}</p>}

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

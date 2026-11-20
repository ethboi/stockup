"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAccount, useConfig } from "wagmi";
import { Clip } from "@/components/Clip";
import { WalletSheet } from "@/components/Shell";
import { byteLength, usd } from "@/lib/format";
import { useHoldings } from "@/lib/holdings";
import { useFeed, useMounted } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { hueStyle } from "@/lib/stocks";
import { postCall, TradeError } from "@/lib/trade";
import type { Band, CallView } from "@/lib/types";

const MAX_BYTES = 140;

function bandOf(dollars: number): Band {
  if (dollars >= 10_000) return 10000;
  if (dollars >= 1_000) return 1000;
  if (dollars >= 100) return 100;
  if (dollars >= 10) return 10;
  return 0;
}

/** Post a call: pick a stock the wallet holds, add one line, get a link. */
export function NewCall() {
  const { t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const mounted = useMounted();
  const account = useAccount();
  const address = mounted ? account.address : undefined;
  const wanted = useSearchParams().get("stock")?.toUpperCase();

  const { data: feed } = useFeed();
  const { holdings, isLoading, refetch } = useHoldings(address, feed?.stocks);

  const [ticker, setTicker] = useState<string | null>(null);
  const [style, setStyle] = useState(0);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<{ id: number; ticker: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);

  // Stocks the wallet holds any of, biggest holding first.
  const held = useMemo(() => holdings.filter((h) => h.balance > 0n).sort((a, b) => b.worth - a.worth), [holdings]);
  const canPost = (h: (typeof held)[number]) => h.balance >= h.floor && h.floor > 0n && h.openCall === 0;

  // Start on the stock the link asked for, or the first one that can be posted.
  useEffect(() => {
    if (ticker || held.length === 0) return;
    const pick = held.find((h) => h.stock.ticker === wanted && canPost(h)) ?? held.find(canPost);
    if (pick) setTicker(pick.stock.ticker);
  }, [held, ticker, wanted]);

  const chosen = held.find((h) => h.stock.ticker === ticker);
  const bytes = byteLength(line);
  const over = bytes > MAX_BYTES;
  const ready = !!chosen && canPost(chosen) && line.trim().length > 0 && !over && !busy;

  const preview: CallView | undefined =
    chosen && address
      ? {
          id: 0,
          creator: address,
          ticker: chosen.stock.ticker,
          postedAt: Math.floor(Date.now() / 1000),
          closedAt: 0,
          style,
          line,
          buyers: 0,
          creatorBuyers: 0,
          open: true,
          band: bandOf(chosen.worth),
        }
      : undefined;

  async function submit() {
    if (!chosen || !ready) return;
    setBusy(true);
    setError(null);
    try {
      const result = await postCall(config, { ticker: chosen.stock.ticker, style, line: line.trim() });
      setPosted({ id: result.callId, ticker: chosen.stock.ticker });
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      refetch();
    } catch (err) {
      setError((err as TradeError).kind === "rejected" ? t("rejected") : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  if (posted) {
    const url = `${location.origin}/c/${posted.id}`;
    const tweet = `https://x.com/intent/post?${new URLSearchParams({ text: line.trim(), url })}`;
    return (
      <div className="sheetpage">
        <h1 className="h1">{t("posted")}</h1>
        <p className="lede">{t("postedHint", { ticker: posted.ticker })}</p>
        <div className="stack">
          <Link className="btn btn-ink" href={`/c/${posted.id}`}>
            {t("viewClip")}
          </Link>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
              } catch {}
            }}
          >
            {copied ? t("copied") : t("copyLink")}
          </button>
          <a className="btn" href={tweet} target="_blank" rel="noreferrer">
            {t("shareX")}
          </a>
        </div>
        <p className="fine">{url}</p>
      </div>
    );
  }

  return (
    <div className="sheetpage">
      <h1 className="h1">{t("newTitle")}</h1>
      <p className="lede">{t("newIntro")}</p>

      {feed && !feed.canBuy ? (
        <p className="alert">{t("notHere")}</p>
      ) : !address ? (
        <>
          <p className="lede">{t("newConnect")}</p>
          <button type="button" className="btn btn-ink" onClick={() => setWalletOpen(true)}>
            {t("connect")}
          </button>
        </>
      ) : isLoading || !feed ? (
        <p className="lede">{t("loading")}</p>
      ) : held.length === 0 ? (
        <>
          <p className="alert">{t("noneHeld")}</p>
          <Link className="btn btn-ink" href="/">
            {t("browse")}
          </Link>
        </>
      ) : (
        <>
          <fieldset className="field">
            <legend>{t("pickStock")}</legend>
            <div className="chips">
              {held.map((h) => (
                <button
                  key={h.stock.ticker}
                  type="button"
                  className="chip"
                  style={hueStyle(h.stock.ticker)}
                  aria-pressed={h.stock.ticker === ticker}
                  disabled={!canPost(h)}
                  onClick={() => setTicker(h.stock.ticker)}
                >
                  {h.stock.ticker}
                  <small>
                    {h.openCall !== 0
                      ? t("alreadyOpen")
                      : h.balance < h.floor
                        ? t("needHold", { usd: "$10" })
                        : usd(h.worth)}
                  </small>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="field">
            <legend>{t("pickStyle")}</legend>
            <div className="chips">
              {[t("styleHold"), t("styleEarnings"), t("styleNews")].map((label, i) => (
                <button key={label} type="button" className="chip" aria-pressed={style === i} onClick={() => setStyle(i)}>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="line">{t("yourLine")}</label>
            <textarea
              id="line"
              className="textarea"
              rows={3}
              value={line}
              placeholder={t("linePlaceholder")}
              onChange={(e) => setLine(e.target.value.replace(/\n/g, " "))}
            />
            <p className="counter" data-over={over}>
              {over ? t("lineOver", { n: bytes - MAX_BYTES }) : t("lineLeft", { n: MAX_BYTES - bytes })}
            </p>
          </div>

          {chosen && preview && (
            <div className="preview">
              <Clip stock={chosen.stock} call={preview} lineOverride={line} active={false} still canBuy />
            </div>
          )}

          {error && <p className="alert">{error}</p>}

          <button type="button" className="btn btn-ink" disabled={!ready} onClick={submit}>
            {busy ? t("posting") : t("postCall")}
          </button>
          <p className="fine">{t("cantEdit")}</p>
        </>
      )}

      {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
    </div>
  );
}

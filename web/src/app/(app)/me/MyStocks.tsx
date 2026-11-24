"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatUnits } from "viem";
import { useConfig } from "wagmi";
import { Area, Spark } from "@/components/Chart";
import { CardIcon, FallIcon, RiseIcon } from "@/components/icons";
import { StockLogo } from "@/components/StockLogo";
import { WalletSheet } from "@/components/Shell";
import { TrialStart } from "@/components/TrialStart";
import { CARDS, IS_PRETEND, STOCK_DECIMALS, TRIAL, USDC_DECIMALS } from "@/lib/chain";
import { pct, shares, usd } from "@/lib/format";
import { useHoldings, type Holding } from "@/lib/holdings";
import { priceAt, useCandles, useCandlesFor, useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { hueStyle } from "@/lib/stocks";
import { closeCall, sellStock, TradeError } from "@/lib/trade";
import type { Candle } from "@/lib/types";
import { useMe } from "@/lib/wallets";

const FIVE_DAYS = 5 * 86400;

/**
 * What today's holdings were worth at each hour of the last five days. Only
 * drawn once every held stock's candles have arrived, so the line never
 * leaves a stock out.
 */
function worthOverTime(held: Holding[], candles: (Candle[] | undefined)[]): number[] {
  if (held.length === 0 || candles.some((c) => !c?.length)) return [];
  const longest = candles.reduce<Candle[]>((a, c) => (c!.length > a.length ? c! : a), []);
  const end = longest[longest.length - 1][0];
  const times = longest.map((c) => c[0]).filter((t) => t >= end - FIVE_DAYS);

  return times.map((t) =>
    held.reduce((sum, h, i) => {
      const tokens = h.worth / h.stock.price;
      return sum + tokens * (priceAt(candles[i], t) ?? candles[i]![0][4]);
    }, 0),
  );
}

/** The listed stocks in the connected wallet: what they are worth, and a way to sell or post. */
export function MyStocks() {
  const { t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const address = useMe();

  const { data: feed } = useFeed();
  const { usdc, holdings, isLoading, refetch } = useHoldings(address, feed?.stocks);
  const held = useMemo(() => holdings.filter((h) => h.balance > 0n).sort((a, b) => b.worth - a.worth), [holdings]);
  const candles = useCandlesFor(held.map((h) => h.stock.ticker));

  const [selling, setSelling] = useState<string | null>(null);
  const [note, setNote] = useState<{ ticker: string; text: string; bad?: boolean } | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);

  const total = held.reduce((sum, h) => sum + h.worth, 0);
  // What the same holdings were worth a day ago, from each stock's 24-hour change.
  const dayAgo = held.reduce((sum, h) => sum + h.worth / (1 + h.stock.change / 100), 0);
  const moved = total - dayAgo;
  const line = worthOverTime(held, candles);

  const mine = (feed?.calls ?? []).filter((c) => address && c.creator.toLowerCase() === address.toLowerCase());
  const throughMine = mine[0]?.creatorBuyers ?? 0;

  async function sell(h: Holding) {
    if (!address || selling) return;
    setSelling(h.stock.ticker);
    setNote(null);
    try {
      const result = await sellStock(config, {
        seller: address,
        ticker: h.stock.ticker,
        amount: h.balance,
        shares: formatUnits(h.balance, STOCK_DECIMALS),
      });
      const got = Number(formatUnits(result.usdcOut, USDC_DECIMALS));
      if (!TRIAL && h.openCall !== 0) {
        // Permanently stamp closedAt and clear openCall so the clip stays closed
        // and the creator can post a fresh clip if they buy back later.
        await closeCall(config, h.openCall).catch(() => {});
      }
      setNote({ ticker: h.stock.ticker, text: t("soldFor", { usd: usd(got) }) });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    } catch (err) {
      const text = (err as TradeError).kind === "rejected" ? t("rejected") : t("sellFailed");
      setNote({ ticker: h.stock.ticker, text, bad: true });
    } finally {
      setSelling(null);
    }
  }

  return (
    <div className="sheetpage">
      {!address && TRIAL ? (
        <>
          <h1 className="h1">{t("mineTitle")}</h1>
          <TrialStart />
        </>
      ) : !address ? (
        <>
          <h1 className="h1">{t("mineTitle")}</h1>
          <p className="lede">{t("mineConnect")}</p>
          <button type="button" className="btn btn-main" onClick={() => setWalletOpen(true)}>
            {t("connect")}
          </button>
        </>
      ) : isLoading || !feed ? (
        <>
          <h1 className="h1">{t("mineTitle")}</h1>
          <p className="lede">{t("loading")}</p>
        </>
      ) : (
        <>
          {CARDS && (
            <Link className="cards-link" href="/cards">
              <CardIcon /> {t("cardsTitle")}
            </Link>
          )}
          <div className="worth">
            <h1 className="worth-label">{t("worthNow")}</h1>
            <p className="worth-total">{usd(total)}</p>
            {held.length > 0 && (
              <p className={`worth-move ${moved >= 0 ? "lit-up" : "lit-down"}`}>
                {moved >= 0 ? <RiseIcon className="tri" /> : <FallIcon className="tri" />}
                {t("dayMove", { usd: usd(Math.abs(moved)), pct: pct(dayAgo ? (moved / dayAgo) * 100 : 0) })}
              </p>
            )}
            {line.length > 1 && (
              <>
                <Area values={line} />
                <p className="worth-note">{t("chartNote")}</p>
              </>
            )}
          </div>

          <p className="cash">
            <span>{TRIAL ? t("toSpendTrial") : IS_PRETEND ? t("toSpendTest") : t("toSpend")}</span>
            <b>{usd(usdc)}</b>
          </p>

          {note && <p className={note.bad ? "alert" : "note"}>{`${note.ticker}: ${note.text}`}</p>}

          {held.length === 0 ? (
            <>
              <p className="lede">{t("mineEmpty")}</p>
              <Link className="btn btn-main" href="/">
                {t("browse")}
              </Link>
            </>
          ) : (
            <>
              <h2 className="h2">
                {t("holdingTitle")}
                <small>{held.length === 1 ? t("stockOne") : t("stocksCount", { n: held.length })}</small>
              </h2>
              <ul className="rows">
                {held.map((h) => (
                  <HoldingRow
                    key={h.stock.ticker}
                    holding={h}
                    selling={selling}
                    onSell={() => sell(h)}
                  />
                ))}
              </ul>
            </>
          )}

          {mine.length > 0 && (
            <Link className="earn" href={`/u/${address}`}>
              <span>
                <b>{t("yourClips")}</b>
                <small>{throughMine === 1 ? t("clipsBoughtOne") : t("clipsBought", { n: throughMine })}</small>
              </span>
            </Link>
          )}

          <p className="hack">{t("hackathon")}</p>
        </>
      )}

      {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
    </div>
  );
}

/** One stock in the wallet: its week, what it is worth, and what can be done with it. */
function HoldingRow({ holding: h, selling, onSell }: { holding: Holding; selling: string | null; onSell: () => void }) {
  const { t } = useLang();
  const { data: candles } = useCandles(h.stock.ticker);
  const up = h.stock.change >= 0;

  return (
    <li className="row" style={hueStyle(h.stock.ticker)}>
      <StockLogo ticker={h.stock.ticker} className="row-mark" />
      <span className="row-main">
        <span className="row-title">{h.stock.name}</span>
        <span className="row-sub">{t("sharesCount", { n: shares(h.shares) })}</span>
      </span>
      <span className={up ? "lit-up" : "lit-down"}>
        <Spark candles={candles} />
      </span>
      <span className="row-side">
        {usd(h.worth)}
        <small className={up ? "lit-up" : "lit-down"}>{pct(h.stock.change)}</small>
      </span>
      <span className="row-acts">
        {h.openCall === 0 && h.balance >= h.floor && h.floor > 0n && (
          <Link className="pill" href={`/new?stock=${h.stock.ticker}`}>
            {t("postClip")}
          </Link>
        )}
        <button type="button" className="pill" disabled={!!selling} onClick={onSell}>
          {selling === h.stock.ticker ? t("selling") : t("sellAll")}
        </button>
      </span>
    </li>
  );
}

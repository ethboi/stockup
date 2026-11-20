"use client";

import Link from "next/link";
import { useState } from "react";
import { formatUnits } from "viem";
import { useAccount, useConfig } from "wagmi";
import { WalletSheet } from "@/components/Shell";
import { STOCK_DECIMALS, USDC_DECIMALS } from "@/lib/chain";
import { shares, usd } from "@/lib/format";
import { useHoldings, type Holding } from "@/lib/holdings";
import { useFeed, useMounted } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { hueStyle } from "@/lib/stocks";
import { sellStock, TradeError } from "@/lib/trade";

/** The listed stocks in the connected wallet, each with a way to sell. */
export function MyStocks() {
  const { t, lang } = useLang();
  const config = useConfig();
  const mounted = useMounted();
  const account = useAccount();
  const address = mounted ? account.address : undefined;

  const { data: feed } = useFeed();
  const { usdc, holdings, isLoading, refetch } = useHoldings(address, feed?.stocks);
  const held = holdings.filter((h) => h.balance > 0n).sort((a, b) => b.worth - a.worth);

  const [selling, setSelling] = useState<string | null>(null);
  const [note, setNote] = useState<{ ticker: string; text: string; bad?: boolean } | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);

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
      setNote({ ticker: h.stock.ticker, text: t("soldFor", { usd: usd(got) }) });
      refetch();
    } catch (err) {
      const text = (err as TradeError).kind === "rejected" ? t("rejected") : t("sellFailed");
      setNote({ ticker: h.stock.ticker, text, bad: true });
    } finally {
      setSelling(null);
    }
  }

  return (
    <div className="sheetpage">
      <h1 className="h1">{t("mineTitle")}</h1>

      {!address ? (
        <>
          <p className="lede">{t("mineConnect")}</p>
          <button type="button" className="btn btn-main" onClick={() => setWalletOpen(true)}>
            {t("connect")}
          </button>
        </>
      ) : isLoading || !feed ? (
        <p className="lede">{t("loading")}</p>
      ) : (
        <>
          <p className="balance">
            <span>{t("usdcBalance")}</span>
            <b>{usd(usdc)}</b>
          </p>

          {note && <p className={note.bad ? "alert" : "lede"}>{`${note.ticker}: ${note.text}`}</p>}

          {held.length === 0 ? (
            <>
              <p className="lede">{t("mineEmpty")}</p>
              <Link className="btn btn-main" href="/">
                {t("browse")}
              </Link>
            </>
          ) : (
            <ul className="rows">
              {held.map((h) => (
                <li className="row" key={h.stock.ticker} style={hueStyle(h.stock.ticker)}>
                  <span className="row-mark">{h.stock.ticker}</span>
                  <span className="row-main">
                    <span className="row-title">{lang === "ja" ? h.stock.ja : h.stock.name}</span>
                    <span className="row-sub">{t("sharesCount", { n: shares(h.shares) })}</span>
                  </span>
                  <span className="row-side">
                    {usd(h.worth)}
                    <button type="button" className="pill" disabled={!!selling} onClick={() => sell(h)}>
                      {selling === h.stock.ticker ? t("selling") : t("sellAll")}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
    </div>
  );
}

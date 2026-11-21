"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatUnits } from "viem";
import { useAccount, useConfig, useConnect } from "wagmi";
import { APP_NAME } from "@/lib/brand";
import { STOCK_DECIMALS, USDC_DECIMALS } from "@/lib/chain";
import { shares, usd } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { playKaChing, primeKaChing } from "@/lib/kaching";
import { nameOf } from "@/lib/names";
import { buyStock, TradeError, type BuyResult } from "@/lib/trade";
import type { CallView, StockView } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Coins } from "./Coins";
import { CheckIcon, CloseIcon } from "./icons";

const AMOUNTS = [5, 20, 50];

/** A holding band as it is written: $100+, $1,000+. */
const bandOf = (band: number) => "$" + band.toLocaleString("en-US") + "+";
const HOLD_MS = 650;

type Phase = { at: "pick" } | { at: "approve" } | { at: "buy" } | { at: "done"; result: BuyResult } | { at: "error"; text: string };

/** The sheet a buy happens in: pick an amount, hold to buy, get a receipt. */
export function BuySheet({ stock, call, onClose }: { stock: StockView; call?: CallView; onClose: () => void }) {
  const { lang, t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const { address } = useAccount();
  const { connectors, connect, isPending: connecting } = useConnect();

  const [amount, setAmount] = useState(AMOUNTS[0]);
  const [phase, setPhase] = useState<Phase>({ at: "pick" });
  const [holding, setHolding] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const sharePrice = stock.price / stock.multiplier;
  const fee = call ? amount * 0.01 : 0;
  const estShares = (amount - fee) / sharePrice;
  const creator = call ? nameOf(call.creator) : "";
  const working = phase.at === "approve" || phase.at === "buy";

  async function run() {
    if (!address || working) return;
    // The press that starts a buy is what lets its sound play at the end.
    primeKaChing();
    setPhase({ at: "buy" });
    try {
      const result = await buyStock(config, {
        buyer: address,
        usd: amount,
        callId: call?.id,
        ticker: stock.ticker,
        onStep: (step) => setPhase({ at: step }),
      });
      setPhase({ at: "done", result });
      playKaChing();
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      queryClient.invalidateQueries({ queryKey: ["balances"] });
    } catch (err) {
      const e = err as TradeError;
      let text = t("failed");
      if (e.kind === "funds" && e.detail) {
        text = t("needUsdc", {
          have: usd(Number(formatUnits(e.detail.have, USDC_DECIMALS))),
          need: usd(Number(formatUnits(e.detail.need, USDC_DECIMALS))),
        });
      } else if (e.kind === "rejected") text = t("rejected");
      else if (e.kind === "closed") text = t("closedLink");
      else if (e.kind === "blocked") text = t("notHere");
      setPhase({ at: "error", text });
    }
  }

  function startHold() {
    if (working) return;
    primeKaChing();
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      run();
    }, HOLD_MS);
  }

  function endHold() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }

  async function shareLink() {
    const url = `${location.origin}${call ? `/c/${call.id}` : `/s/${stock.ticker}`}`;
    try {
      if (navigator.share) await navigator.share({ url, title: `${stock.ticker} on ${APP_NAME}` });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {}
  }

  const close = working ? undefined : onClose;

  if (phase.at === "done") {
    const got = Number(formatUnits(phase.result.stockOut, STOCK_DECIMALS)) * stock.multiplier;
    const paid = Number(formatUnits(phase.result.usdcIn, USDC_DECIMALS));
    const feePaid = Number(formatUnits(phase.result.fee, USDC_DECIMALS));
    return (
      <div className="scrim" onClick={onClose}>
        {/* Ka-ching: coins fly up from the top of the receipt. */}
        <Coins />
        <div
          className="sheet"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
          // Tell the coins where the top of the sheet is.
          ref={(el) => void el?.parentElement?.style.setProperty("--sheet-h", `${el.offsetHeight}px`)}
        >
          <div className="sheet-head">
            <div>
              <h2 className="sheet-title sheet-title-big">{t("bought")}</h2>
              <p className="sheet-sub">{t("boughtLine", { n: shares(got), ticker: stock.ticker })}</p>
            </div>
            <button type="button" className="x" onClick={onClose} aria-label={t("done")}>
              <CloseIcon />
            </button>
          </div>

          {/* The receipt: a ticket with what was bought, what it cost and who it went through. */}
          <div className="receipt">
            <p className="receipt-head">
              <span className="receipt-tick">
                <CheckIcon />
              </span>
              <span className="receipt-id">
                <b>{stock.ticker}</b>
                <small>{call ? t("via", { name: creator }) : t("direct")}</small>
              </span>
              {call && <Avatar address={call.creator} />}
            </p>
            <dl className="receipt-lines">
              <div>
                <dt>{t("got")}</dt>
                <dd>{t("sharesCount", { n: shares(got) })}</dd>
              </div>
              <div>
                <dt>{t("paid")}</dt>
                <dd>{usd(paid)}</dd>
              </div>
              <div>
                <dt>{call ? t("creatorFee", { name: creator }) : t("noFee")}</dt>
                <dd>{call ? usd(feePaid) : t("free")}</dd>
              </div>
            </dl>
            <p className="receipt-no">
              {t("receipt")} <span>No. {String(call?.id ?? 0).padStart(4, "0")}</span>
            </p>
          </div>
          <div className="stack">
            <Link className="btn btn-main" href={`/new?stock=${stock.ticker}`} onClick={onClose}>
              {t("ownLink")}
            </Link>
            <button type="button" className="btn" onClick={shareLink}>
              {copied ? t("copied") : t("share")}
            </button>
            <button type="button" className="btn" onClick={onClose}>
              {t("done")}
            </button>
          </div>
          <p className="fine">{t("ownLinkHint", { ticker: stock.ticker })}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="scrim" onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">{t("buyTitle", { name: lang === "ja" ? stock.ja : stock.name })}</h2>
            <p className="sheet-sub">{t("atPrice", { ticker: stock.ticker, price: usd(sharePrice) })}</p>
          </div>
          <button type="button" className="x" onClick={close} disabled={working} aria-label={t("done")}>
            <CloseIcon />
          </button>
        </div>

        {call && (
          <p className="via">
            <Avatar address={call.creator} />
            <span>
              {t("via", { name: creator })}
              <small>{t("viaNote", { name: creator, band: bandOf(call.band), ticker: stock.ticker })}</small>
            </span>
          </p>
        )}

        {phase.at === "error" && <p className="alert">{phase.text}</p>}

        <fieldset className="amounts" disabled={working}>
          <legend>{t("amount")}</legend>
          {AMOUNTS.map((a) => (
            <button key={a} type="button" aria-pressed={a === amount} onClick={() => setAmount(a)}>
              ${a}
              {/* What that much buys, after the creator's 1%. */}
              <small>{`${shares((a * (call ? 0.99 : 1)) / sharePrice)} ${stock.ticker}`}</small>
            </button>
          ))}
        </fieldset>

        <dl className="lines">
          <div>
            <dt>{t("youGet")}</dt>
            <dd>{t("sharesOf", { n: shares(estShares), ticker: stock.ticker })}</dd>
          </div>
          <div>
            <dt>{call ? t("creatorFee", { name: creator }) : t("noFee")}</dt>
            <dd>{call ? usd(fee) : t("free")}</dd>
          </div>
          <div>
            <dt>{t("payWith")}</dt>
            <dd>{t("usdcOnBase")}</dd>
          </div>
        </dl>

        {address ? (
          <>
            <button
              type="button"
              className="hold"
              data-holding={holding}
              style={{ ["--hold-ms" as string]: `${HOLD_MS}ms` }}
              disabled={working}
              onPointerDown={startHold}
              onPointerUp={endHold}
              onPointerLeave={endHold}
              onPointerCancel={endHold}
              onContextMenu={(e) => e.preventDefault()}
              // A click with no pointer behind it came from the keyboard.
              onClick={(e) => e.detail === 0 && run()}
            >
              <span>
                {phase.at === "approve"
                  ? t("approving", { usd: usd(amount) })
                  : phase.at === "buy"
                    ? t("buying")
                    : holding
                      ? t("keepHolding")
                      : phase.at === "error"
                        ? t("tryAgain")
                        : t("holdToBuyUsd", { usd: `$${amount}` })}
              </span>
            </button>
            <p className="fine hold-hint">{t("holdHint")}</p>
          </>
        ) : (
          <>
            <div className="stack">
              {connectors.map((c) => (
                <button key={c.uid} type="button" className="btn" disabled={connecting} onClick={() => connect({ connector: c })}>
                  {c.name}
                </button>
              ))}
            </div>
            <p className="fine">{t("chooseWallet")}</p>
          </>
        )}
      </div>
    </div>
  );
}

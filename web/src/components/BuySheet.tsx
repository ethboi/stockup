"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatUnits } from "viem";
import { useConfig } from "wagmi";
import { APP_NAME } from "@/lib/brand";
import { IS_PRETEND, IS_TESTNET, STOCK_DECIMALS, TRIAL, USDC_DECIMALS } from "@/lib/chain";
import { shares, usd } from "@/lib/format";
import { getTestFunds, useFunding } from "@/lib/funds";
import { useLang } from "@/lib/i18n";
import { playKaChing, primeKaChing } from "@/lib/kaching";
import { isTrialWallet } from "@/lib/names";
import { buyStock, TradeError, type BuyResult } from "@/lib/trade";
import { claimTrial } from "@/lib/trial";
import type { CallView, StockView } from "@/lib/types";
import { useMe, useNames, useWallets } from "@/lib/wallets";
import { Avatar } from "./Avatar";
import { Coins } from "./Coins";
import { CloseIcon } from "./icons";

const AMOUNTS = [5, 20, 50];

/** A holding band as it is written: $100+, $1,000+. */
const bandOf = (band: number) => "$" + band.toLocaleString("en-US") + "+";
const HOLD_MS = 650;

type Phase =
  | { at: "pick" }
  | { at: "funds" }
  | { at: "approve" }
  | { at: "buy" }
  | { at: "done"; result: BuyResult }
  | { at: "error"; text: string };

/** The sheet a buy happens in: pick an amount, hold to buy, get a receipt. */
export function BuySheet({ stock, call, onClose }: { stock: StockView; call?: CallView; onClose: () => void }) {
  const { lang, t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const address = useMe();
  const nameOf = useNames();
  const { choices, open, isPending: connecting } = useWallets();
  // A wallet that has just connected may still be waiting for its test funds.
  const fundsOnTheWay = useFunding().state === "asking";

  const [amount, setAmount] = useState(AMOUNTS[0]);
  const [phase, setPhase] = useState<Phase>({ at: "pick" });
  const [holding, setHolding] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const sharePrice = stock.price / stock.multiplier;
  // The visitor's own trial clip: buying through it costs them no fee.
  const own = !!call && isTrialWallet(call.creator);
  const charged = !!call && !own;
  const fee = charged ? amount * 0.01 : 0;
  const estShares = (amount - fee) / sharePrice;
  const creator = call ? nameOf(call.creator) : "";
  const through = own ? t("viaOwn") : t("via", { name: creator });
  const working = phase.at === "funds" || phase.at === "approve" || phase.at === "buy";

  async function run() {
    if (!address || working) return;
    // The press that starts a buy is what lets its sound play at the end.
    primeKaChing();
    setPhase({ at: "buy" });
    const buy = () =>
      buyStock(config, {
        buyer: address,
        usd: amount,
        callId: call?.id,
        ticker: stock.ticker,
        onStep: (step) => setPhase({ at: step }),
      });
    try {
      let result: BuyResult;
      try {
        result = await buy();
      } catch (err) {
        // On the test network a wallet short of gas or test dollars is topped
        // up, and the buy goes again. The trial does the same from its own faucet.
        if (!IS_TESTNET || (err as TradeError).kind !== "funds") throw err;
        setPhase({ at: "funds" });
        const toppedUp = TRIAL ? claimTrial() > 0 : await getTestFunds(config, address);
        if (!toppedUp) throw err;
        setPhase({ at: "buy" });
        result = await buy();
      }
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
    // A trial clip exists in this browser only, so what is shared is the stock.
    const url = `${location.origin}${call && !own ? `/c/${call.id}` : `/s/${stock.ticker}`}`;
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
      // PopChing: the screen turns blue, the cat comes up with coins around it,
      // and the receipt sits on glass underneath.
      <div className="win" role="dialog" aria-modal="true" aria-label={t("bought")}>
        <div className="win-top">
          <h2 className="win-title">{t("bought")}</h2>
          <p className="win-sub">
            {t(TRIAL ? "boughtLineTrial" : "boughtLine", { n: shares(got), ticker: stock.ticker })}
          </p>
        </div>

        <div className="win-stage" aria-hidden="true">
          <span className="win-glow" />
          <Coins />
          <span className="win-cat" />
        </div>

        <div className="receipt">
          <p className="receipt-head">
            {call && <Avatar address={call.creator} />}
            <span className="receipt-id">
              <b>{stock.ticker}</b>
              <small>{call ? through : t("direct")}</small>
            </span>
            <span className="receipt-no">
              {t("receipt")} No. {String(call?.id ?? 0).padStart(4, "0")}
            </span>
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
              <dt>{charged ? t("creatorFee", { name: creator }) : t("noFee")}</dt>
              <dd>{charged ? usd(feePaid) : t("free")}</dd>
            </div>
          </dl>
          <Link className="btn btn-main" href={`/new?stock=${stock.ticker}`} onClick={onClose}>
            {t("ownLink")}
          </Link>
          <div className="win-acts">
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
              {through}
              <small>
                {own
                  ? t("viaOwnNote")
                  : call.postedAt > 0
                    ? t("viaNote", { name: creator, band: bandOf(call.band), ticker: stock.ticker })
                    : // An example clip is on no chain, so there is no holding to quote.
                      t("viaNotePlain", { name: creator })}
              </small>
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
              <small>{`${shares((a * (charged ? 0.99 : 1)) / sharePrice)} ${stock.ticker}`}</small>
            </button>
          ))}
        </fieldset>

        <dl className="lines">
          <div>
            <dt>{t("youGet")}</dt>
            <dd>{t("sharesOf", { n: shares(estShares), ticker: stock.ticker })}</dd>
          </div>
          <div>
            <dt>{charged ? t("creatorFee", { name: creator }) : t("noFee")}</dt>
            <dd>{charged ? usd(fee) : t("free")}</dd>
          </div>
          <div>
            <dt>{t("payWith")}</dt>
            <dd>{TRIAL ? t("trialDollars") : IS_PRETEND ? t("testDollars") : t("usdcOnBase")}</dd>
          </div>
        </dl>

        {address ? (
          <>
            <button
              type="button"
              className="hold"
              data-holding={holding}
              style={{ ["--hold-ms" as string]: `${HOLD_MS}ms` }}
              disabled={working || fundsOnTheWay}
              onPointerDown={startHold}
              onPointerUp={endHold}
              onPointerLeave={endHold}
              onPointerCancel={endHold}
              onContextMenu={(e) => e.preventDefault()}
              // A click with no pointer behind it came from the keyboard.
              onClick={(e) => e.detail === 0 && run()}
            >
              <span>
                {phase.at === "funds" || fundsOnTheWay
                  ? t("gettingFunds")
                  : phase.at === "approve"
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
            {IS_PRETEND && <p className="fine test-line">{TRIAL ? t("trialNote") : t("testNote")}</p>}
          </>
        ) : TRIAL ? (
          // No wallet to choose in trial mode: one claim from its faucet and the button is there to hold.
          <>
            <div className="stack">
              <button type="button" className="btn btn-main" onClick={() => claimTrial()}>
                {t("trialClaim")}
              </button>
            </div>
            <p className="fine">{t("trialNote")}</p>
          </>
        ) : (
          <>
            <div className="stack">
              {choices.map((c) => (
                <button
                  key={c.connector.uid}
                  type="button"
                  className={c.main ? "btn btn-main" : "btn"}
                  disabled={connecting}
                  onClick={() => open(c.connector)}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <p className="fine">{IS_PRETEND ? t("testNote") : t("chooseWallet")}</p>
          </>
        )}
      </div>
    </div>
  );
}

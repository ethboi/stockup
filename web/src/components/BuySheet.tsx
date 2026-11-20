"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatUnits } from "viem";
import { useAccount, useConfig, useConnect } from "wagmi";
import { STOCK_DECIMALS, USDC_DECIMALS } from "@/lib/chain";
import { shares, usd } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { nameOf, sealOf } from "@/lib/names";
import { buyStock, TradeError, type BuyResult } from "@/lib/trade";
import type { CallView, StockView } from "@/lib/types";
import { CloseIcon } from "./icons";
import { Seal } from "./Seal";

const AMOUNTS = [5, 20, 50];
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
      if (navigator.share) await navigator.share({ url, title: `${stock.ticker} on Stock Up` });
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
        <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <div className="receipt">
            {/* Bought through a creator: their seal. Bought direct: the app's own 買. */}
            {call ? (
              <Seal text={sealOf(call.creator)} />
            ) : (
              <span className="receipt-mark" lang="ja" aria-hidden="true">
                買
              </span>
            )}
            <h2 className="sheet-title">{t("bought")}</h2>
            <p>{t("boughtLine", { n: shares(got), ticker: stock.ticker })}</p>
            {call && feePaid > 0 && <p>{t("feeLine", { fee: usd(feePaid), usd: usd(paid), name: creator })}</p>}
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
            <h2 className="sheet-title">{t("buyOf", { usd: `$${amount}`, ticker: stock.ticker })}</h2>
            <p className="sheet-sub">
              {lang === "ja" ? stock.ja : stock.name} · {t("perShare", { price: usd(sharePrice) })}
            </p>
          </div>
          <button type="button" className="x" onClick={close} disabled={working} aria-label={t("done")}>
            <CloseIcon />
          </button>
        </div>

        {phase.at === "error" && <p className="alert">{phase.text}</p>}

        <fieldset className="amounts" disabled={working}>
          <legend>{t("amount")}</legend>
          {AMOUNTS.map((a) => (
            <button key={a} type="button" aria-pressed={a === amount} onClick={() => setAmount(a)}>
              ${a}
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
          <div className="sum">
            <dt>{t("total")}</dt>
            <dd>{usd(amount)}</dd>
          </div>
        </dl>

        {address ? (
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
                      : t("holdToBuy")}
            </span>
          </button>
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

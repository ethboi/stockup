"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFollows } from "@/lib/follows";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import type { CallView, StockView } from "@/lib/types";
import { BuySheet } from "./BuySheet";
import { LogoMark } from "./Logo";
import { Slide } from "./Slide";

type Item = { key: string; stock: StockView; call?: CallView };
type Tab = "following" | "you" | "market";

/** Sent by the up and down buttons beside the phone on a wide screen. */
export const STEP_EVENT = "stockup:step";

/**
 * The feed: one clip per screen, swiped vertically.
 *
 * "Following" is the clips of the creators this browser follows, newest
 * first. "For you" is creators' videos, with a market board for a stock nobody has
 * called worked in after every second one. "Market" is a board for every
 * listed stock, biggest move first. A link to a call or a stock opens the
 * feed on that clip.
 */
export function FeedView({ startCall, startTicker }: { startCall?: number; startTicker?: string }) {
  const { t } = useLang();
  const { data, error, isLoading } = useFeed();
  const follows = useFollows();
  // `?still=1` holds every clip still, for screenshots and tests.
  const frozen = useSearchParams().get("still") === "1";
  const feedRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("you");
  const [active, setActive] = useState(0);
  const [buying, setBuying] = useState<Item | null>(null);

  const items = useMemo<Item[]>(() => {
    if (!data) return [];
    const byMove = [...data.stocks].sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    if (tab === "market") return byMove.map((stock) => ({ key: `stock-${stock.ticker}`, stock }));

    const stocks = new Map(data.stocks.map((s) => [s.ticker, s]));
    const out: Item[] = [];

    const asItem = (c: CallView): Item | null => {
      const stock = stocks.get(c.ticker);
      return stock ? { key: `call-${c.id}`, stock, call: c } : null;
    };

    if (tab === "following") {
      return data.calls
        .filter((c) => follows.includes(c.creator.toLowerCase()))
        .sort((a, b) => b.postedAt - a.postedAt || b.id - a.id)
        .map(asItem)
        .filter((i): i is Item => !!i);
    }

    const first = startCall ? data.calls.find((c) => c.id === startCall) : undefined;
    if (first) {
      const item = asItem(first);
      if (item) out.push(item);
    }
    if (startTicker && stocks.has(startTicker)) {
      out.push({ key: `stock-${startTicker}`, stock: stocks.get(startTicker)! });
    }

    // Open calls, the ones with most buyers first.
    const calls = data.calls
      .filter((c) => c !== first && c.open)
      .sort((a, b) => b.buyers - a.buyers || b.id - a.id)
      .map(asItem)
      .filter((i): i is Item => !!i);

    // Stocks with no open call, biggest move first.
    const called = new Set(data.calls.filter((c) => c.open).map((c) => c.ticker));
    const markets = byMove
      .filter((s) => !called.has(s.ticker) && s.ticker !== startTicker)
      .map((stock): Item => ({ key: `stock-${stock.ticker}`, stock }));

    while (calls.length || markets.length) {
      out.push(...calls.splice(0, 2));
      out.push(...markets.splice(0, 1));
    }
    return out;
  }, [data, tab, follows, startCall, startTicker]);

  // The clip that fills the screen is the one that plays.
  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.length, tab]);

  function choose(next: Tab) {
    if (next === tab) return;
    setTab(next);
    setActive(0);
    feedRef.current?.scrollTo({ top: 0 });
  }

  const step = useCallback((by: number) => {
    const root = feedRef.current;
    if (root) root.scrollBy({ top: by * root.clientHeight, behavior: "smooth" });
  }, []);

  // Arrow keys, and the buttons beside the phone, move one clip at a time.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (buying || (e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "ArrowDown") step(1);
      else if (e.key === "ArrowUp") step(-1);
      else return;
      e.preventDefault();
    };
    const onStep = (e: Event) => step((e as CustomEvent<number>).detail);
    window.addEventListener("keydown", onKey);
    window.addEventListener(STEP_EVENT, onStep);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(STEP_EVENT, onStep);
    };
  }, [buying, step]);

  if (isLoading) {
    return (
      <div className="notice">
        <LogoMark />
        {t("loading")}
      </div>
    );
  }

  if (!data) return <div className="notice">{error ? t("feedDown") : t("emptyFeed")}</div>;
  if (items.length === 0 && tab !== "following") return <div className="notice">{t("emptyFeed")}</div>;

  // Keep the sheet's numbers live while it is open.
  const buyingNow = buying && (items.find((i) => i.key === buying.key) ?? buying);

  return (
    <>
      <div className="feedtabs" role="group" aria-label={t("feed")}>
        <button type="button" aria-pressed={tab === "following"} onClick={() => choose("following")}>
          {t("tabFollowing")}
        </button>
        <button type="button" aria-pressed={tab === "you"} onClick={() => choose("you")}>
          {t("tabYou")}
        </button>
        <button type="button" aria-pressed={tab === "market"} onClick={() => choose("market")}>
          {t("tabMarket")}
        </button>
      </div>

      {tab === "following" && items.length === 0 && (
        <div className="follow-empty">
          <p>{t("followingEmpty")}</p>
          <Link className="btn btn-main" href="/top">
            {t("followingFind")}
          </Link>
        </div>
      )}

      <div className="feed" ref={feedRef}>
        {items.map((item, index) =>
          Math.abs(index - active) <= 1 ? (
            <div key={item.key} className="slot" data-index={index}>
              <Slide
                stock={item.stock}
                call={item.call}
                tape={item.call ? undefined : data.stocks}
                active={index === active && !buying}
                still={frozen}
                canBuy={data.canBuy}
                onBuy={() => setBuying(item)}
              />
            </div>
          ) : (
            // A clip far from the screen is only a space the right height.
            <div key={item.key} className="slot" data-index={index} />
          ),
        )}
      </div>
      {buyingNow && <BuySheet stock={buyingNow.stock} call={buyingNow.call} onClose={() => setBuying(null)} />}
    </>
  );
}

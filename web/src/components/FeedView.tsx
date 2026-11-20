"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import type { CallView, StockView } from "@/lib/types";
import { BuySheet } from "./BuySheet";
import { Clip } from "./Clip";

type Item = { key: string; stock: StockView; call?: CallView };

/**
 * The feed: one clip per screen, swiped vertically. Creators' open calls come
 * first, then an automatic clip for every listed stock, biggest move first.
 * A link to a call or a stock opens the feed with that clip on top.
 */
export function FeedView({ startCall, startTicker }: { startCall?: number; startTicker?: string }) {
  const { t } = useLang();
  const { data, error, isLoading } = useFeed();
  // `?still=1` draws every clip finished and unmoving, for screenshots and tests.
  const frozen = useSearchParams().get("still") === "1";
  const feedRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [buying, setBuying] = useState<Item | null>(null);

  const items = useMemo<Item[]>(() => {
    if (!data) return [];
    const stocks = new Map(data.stocks.map((s) => [s.ticker, s]));
    const out: Item[] = [];

    const asItem = (c: CallView): Item | null => {
      const stock = stocks.get(c.ticker);
      return stock ? { key: `call-${c.id}`, stock, call: c } : null;
    };

    const first = startCall ? data.calls.find((c) => c.id === startCall) : undefined;
    if (first) {
      const item = asItem(first);
      if (item) out.push(item);
    }
    if (startTicker && stocks.has(startTicker)) {
      out.push({ key: `stock-${startTicker}`, stock: stocks.get(startTicker)! });
    }

    for (const c of data.calls) {
      if (c === first || !c.open) continue;
      const item = asItem(c);
      if (item) out.push(item);
    }

    const byMove = [...data.stocks].sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    for (const stock of byMove) {
      if (stock.ticker === startTicker) continue;
      out.push({ key: `stock-${stock.ticker}`, stock });
    }
    return out;
  }, [data, startCall, startTicker]);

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
    root.querySelectorAll(".slide").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.length]);

  if (isLoading) {
    return (
      <div className="notice">
        <span className="notice-mark" aria-hidden="true">
          株
        </span>
        {t("loading")}
      </div>
    );
  }

  if (!data) {
    return <div className="notice">{error ? t("feedDown") : t("emptyFeed")}</div>;
  }

  if (items.length === 0) return <div className="notice">{t("emptyFeed")}</div>;

  // Keep the sheet's numbers live while it is open.
  const buyingNow = buying && (items.find((i) => i.key === buying.key) ?? buying);

  return (
    <>
      <div className="feed" ref={feedRef}>
        {items.map((item, index) => (
          <div className="slide" key={item.key} data-index={index}>
            {Math.abs(index - active) <= 1 ? (
              <Clip
                stock={item.stock}
                call={item.call}
                active={index === active && !buying}
                still={frozen || (index === active && !!buying)}
                canBuy={data.canBuy}
                onBuy={() => setBuying(item)}
              />
            ) : null}
          </div>
        ))}
      </div>
      {buyingNow && <BuySheet stock={buyingNow.stock} call={buyingNow.call} onClose={() => setBuying(null)} />}
    </>
  );
}

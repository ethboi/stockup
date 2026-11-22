"use client";

import { useEffect, useRef } from "react";
import { Avatar } from "@/components/Avatar";
import { CheckIcon } from "@/components/icons";
import { Move } from "@/components/Slide";
import { StockLogo } from "@/components/StockLogo";
import { useReducedMotion } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { nameOf, previewOf } from "@/lib/names";
import { hueStyle } from "@/lib/stocks";
import type { CallView, StockView } from "@/lib/types";

export type Clip = { call: CallView; stock: StockView };

type Props = {
  clip: Clip;
  /** Where a tap goes. Without it the card is a picture, not a link. */
  href?: string;
  /** Shown as closed: grey, with the Sold plate across it. */
  sold?: boolean;
  /** The tag under the name: what the creator holds. */
  proof?: string;
};

/**
 * One creator's clip as a card: their video, playing silently while it is on
 * screen, with who they are, what they said and the stock's price today.
 */
export function ClipCard({ clip: { call, stock }, href, sold, proof }: Props) {
  const { t } = useLang();
  const reduced = useReducedMotion();
  const card = useRef<HTMLAnchorElement & HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const small = previewOf(call.creator);
  const src = small?.video ?? call.video ?? undefined;

  // Play while most of the card is on screen, and never for a closed clip.
  useEffect(() => {
    const el = card.current;
    const v = video.current;
    if (!el || !v) return;
    if (reduced || sold) {
      v.pause();
      return;
    }
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.6 },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      v.pause();
    };
  }, [reduced, sold, src]);

  const inside = (
    <>
      <video
        ref={video}
        // A creator's own upload has no small copy, so the frame comes from the clip itself.
        src={small ? src : src && `${src}#t=0.6`}
        poster={small?.still}
        muted
        loop
        playsInline
        preload={small ? "none" : "metadata"}
      />
      <span className="clip-who">
        <Avatar address={call.creator} />
        <span>
          {nameOf(call.creator)}
          {proof && (
            <span className="proof" data-sold={!!sold}>
              {!sold && <CheckIcon />}
              {sold ? t("sold") : proof}
            </span>
          )}
        </span>
      </span>
      {sold && <b className="clip-sold">{t("sold")}</b>}
      <span className="clip-line">{call.line}</span>
      <span className="clip-stock">
        <StockLogo ticker={stock.ticker} className="clip-logo" />
        <b>{stock.ticker}</b>
        <span className={stock.change >= 0 ? "lit-up" : "lit-down"}>
          <Move value={stock.change} />
        </span>
      </span>
    </>
  );

  const shared = { className: "clip", style: hueStyle(stock.ticker), "data-sold": !!sold };
  return href ? (
    <a ref={card} href={href} aria-label={`${nameOf(call.creator)}, ${stock.ticker}: ${call.line}`} {...shared}>
      {inside}
    </a>
  ) : (
    <div ref={card} {...shared}>
      {inside}
    </div>
  );
}

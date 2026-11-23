"use client";

import Link from "next/link";
import { useState } from "react";
import { useConfig } from "wagmi";
import { Avatar } from "@/components/Avatar";
import { CardIcon } from "@/components/icons";
import { WalletSheet } from "@/components/Shell";
import { StockLogo } from "@/components/StockLogo";
import { stillOf, useCards, type CardState } from "@/lib/cards";
import { CARDS, TRIAL } from "@/lib/chain";
import { pct } from "@/lib/format";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { isExample } from "@/lib/names";
import { moveOf } from "@/lib/record";
import { collectCard } from "@/lib/trade";
import type { CallView, StockView } from "@/lib/types";
import { useMe, useNames } from "@/lib/wallets";

type CardSetData = { creator: `0x${string}`; calls: CallView[]; have: number };

/**
 * The visitor's cards, by trader: each trader's clips are a set, with the
 * cards collected so far, the ones ready to collect, and empty places for the
 * clips still to buy through.
 */
export function Cards() {
  const { t } = useLang();
  const me = useMe();
  const { data: feed, isLoading } = useFeed();
  const { cards, ready, refetch } = useCards(me, feed?.calls);
  const [walletOpen, setWalletOpen] = useState(false);

  const byCreator = new Map<string, CallView[]>();
  for (const c of feed?.calls ?? []) byCreator.set(c.creator, [...(byCreator.get(c.creator) ?? []), c]);
  // The sets the visitor has started, or can start now: most complete first.
  const sets: CardSetData[] = [...byCreator.entries()]
    .map(([creator, calls]) => ({
      creator: creator as `0x${string}`,
      calls: [...calls].sort((a, b) => a.id - b.id),
      have: calls.filter((c) => (cards.get(c.id)?.edition ?? 0) > 0).length,
    }))
    .filter((s) => s.calls.some((c) => cards.get(c.id)?.edition || cards.get(c.id)?.canCollect))
    .sort((a, b) => b.have / b.calls.length - a.have / a.calls.length || b.have - a.have);

  const total = sets.reduce((n, s) => n + s.have, 0);
  const done = sets.filter((s) => s.have === s.calls.length).length;
  const stocks = new Map((feed?.stocks ?? []).map((s) => [s.ticker, s]));

  return (
    <div className="sheetpage">
      <h1 className="h1">{t("cardsTitle")}</h1>
      <p className="lede">{t("cardsLede")}</p>

      {TRIAL || !CARDS ? (
        <p className="lede">{t("cardsSoon")}</p>
      ) : !me ? (
        <>
          <p className="lede">{t("cardsConnect")}</p>
          <button type="button" className="btn btn-main" onClick={() => setWalletOpen(true)}>
            {t("connect")}
          </button>
        </>
      ) : isLoading || !feed || !ready ? (
        <p className="lede">{t("loading")}</p>
      ) : sets.length === 0 ? (
        <>
          <p className="lede">{t("cardsEmpty")}</p>
          <Link className="btn btn-main" href="/">
            {t("feed")}
          </Link>
        </>
      ) : (
        <>
          <p className="cards-tally">
            {total === 1 ? t("cardsOne") : t("cardsCount", { n: total })}
            {done > 0 && <> · {done === 1 ? t("cardsSetsOne") : t("cardsSets", { n: done })}</>}
          </p>
          {sets.map((s) => (
            <CardSet key={s.creator} set={s} cards={cards} stocks={stocks} onCollected={refetch} />
          ))}
          {sets.some((s) => isExample(s.creator)) && <p className="fine">{t("exampleNoteChain")}</p>}
        </>
      )}

      {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
    </div>
  );
}

function CardSet({
  set,
  cards,
  stocks,
  onCollected,
}: {
  set: CardSetData;
  cards: Map<number, CardState>;
  stocks: Map<string, StockView>;
  onCollected: () => void;
}) {
  const { t } = useLang();
  const nameOf = useNames();
  const complete = set.have === set.calls.length;

  return (
    <section className="card-set" aria-label={nameOf(set.creator)}>
      <Link className="card-set-head" href={`/u/${set.creator}`}>
        <Avatar address={set.creator} />
        <span className="row-title">{nameOf(set.creator)}</span>
        <span className="card-set-count" data-done={complete}>
          {complete ? t("cardsSetDone") : t("cardsSetOf", { have: set.have, total: set.calls.length })}
        </span>
      </Link>
      <ul className="card-row">
        {set.calls.map((call) => (
          <li key={call.id}>
            <Card call={call} card={cards.get(call.id)} stock={stocks.get(call.ticker)} onCollected={onCollected} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One card: collected, ready to collect, or an empty place that links to the clip. */
function Card({
  call,
  card,
  stock,
  onCollected,
}: {
  call: CallView;
  card: CardState | undefined;
  stock: StockView | undefined;
  onCollected: () => void;
}) {
  const { t } = useLang();
  const config = useConfig();
  const nameOf = useNames();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const still = stillOf(call);
  const move = moveOf(call, stock);
  const owned = (card?.edition ?? 0) > 0;

  if (!owned && !card?.canCollect) {
    return (
      <Link className="pcard pcard-missing" href={`/c/${call.id}`}>
        <span className="pcard-ticker">{call.ticker}</span>
        <span className="pcard-hint">{t("cardsMissing")}</span>
      </Link>
    );
  }

  async function collect() {
    setWorking(true);
    setFailed(false);
    try {
      await collectCard(config, call.id);
      onCollected();
    } catch {
      setFailed(true);
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="pcard" data-owned={owned}>
      <Link className="pcard-face" href={`/c/${call.id}`} aria-label={`${nameOf(call.creator)}, ${call.ticker}`}>
        {still ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={still} alt="" loading="lazy" />
        ) : (
          <StockLogo ticker={call.ticker} className="pcard-logo" />
        )}
        <span className="pcard-ticker">{call.ticker}</span>
        {move !== null && (
          <span className="pcard-move" data-down={move < 0}>
            {pct(move, 1)}
          </span>
        )}
      </Link>
      <div className="pcard-foot">
        {owned ? (
          <span className="pcard-ed">{t("cardsEdition", { n: card!.edition, total: card!.collected })}</span>
        ) : (
          <button type="button" className="pcard-collect" onClick={collect} disabled={working}>
            <CardIcon /> {working ? t("collecting") : t("collect")}
          </button>
        )}
      </div>
      {failed && <span className="pcard-hint bad">{t("collectFailed")}</span>}
    </div>
  );
}

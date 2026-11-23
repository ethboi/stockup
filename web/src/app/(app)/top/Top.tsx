"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { pct } from "@/lib/format";
import { useFeed } from "@/lib/hooks";
import { TRIAL } from "@/lib/chain";
import { useLang } from "@/lib/i18n";
import { isExample } from "@/lib/names";
import { ranked, records, type CreatorRecord } from "@/lib/record";
import { useNames } from "@/lib/wallets";

type Sort = "move" | "buyers";

/** Every creator, ranked by how their stocks have done since they posted, or by who bought through them. */
export function Top() {
  const { t } = useLang();
  const { data: feed, isLoading } = useFeed();
  const [sort, setSort] = useState<Sort>("move");

  const all = feed ? records(feed.calls, feed.stocks) : [];
  const list = sort === "move" ? ranked(all) : [...all].sort((a, b) => b.buyers - a.buyers);

  return (
    <div className="sheetpage">
      <h1 className="h1">{t("topTitle")}</h1>
      <p className="lede">{t("topLede")}</p>

      <div className="lang sort" role="group" aria-label={t("topTitle")}>
        <button type="button" aria-pressed={sort === "move"} onClick={() => setSort("move")}>
          {t("sortMove")}
        </button>
        <button type="button" aria-pressed={sort === "buyers"} onClick={() => setSort("buyers")}>
          {t("sortBuyers")}
        </button>
      </div>

      {isLoading || !feed ? (
        <p className="lede">{t("loading")}</p>
      ) : list.length === 0 ? (
        <p className="lede">{t("noCalls")}</p>
      ) : (
        <ol className="rows ranks">
          {list.map((r, i) => (
            <RankRow key={r.creator} record={r} place={i + 1} sort={sort} />
          ))}
        </ol>
      )}

      {all.some((r) => isExample(r.creator)) && <p className="fine">{t(TRIAL ? "exampleNote" : "exampleNoteChain")}</p>}
    </div>
  );
}

function RankRow({ record: r, place, sort }: { record: CreatorRecord; place: number; sort: Sort }) {
  const { t } = useLang();
  const nameOf = useNames();
  const n = r.calls.length;

  return (
    <li>
      <Link className="row rank" href={`/u/${r.creator}`}>
        <span className="rank-place" data-podium={place <= 3}>
          {place}
        </span>
        <Avatar address={r.creator} />
        <span className="row-main">
          <span className="row-title">{nameOf(r.creator)}</span>
          <span className="row-sub">
            {r.counted > 0 ? t("upOf", { up: r.up, n: r.counted }) : n === 1 ? t("clipOne") : t("clipsCount", { n })}
          </span>
        </span>
        <span className="row-side">
          {sort === "buyers" ? (
            <>
              {r.buyers}
              <small>{t("statBuyers")}</small>
            </>
          ) : r.average === null ? (
            <small>{t("tooNew")}</small>
          ) : (
            <>
              <span className={r.average >= 0 ? "lit-up" : "lit-down"}>{pct(r.average, 1)}</span>
              {r.best && r.counted > 1 && <small>{t("bestPick", { ticker: r.best.call.ticker, x: pct(r.best.move, 1) })}</small>}
            </>
          )}
        </span>
      </Link>
    </li>
  );
}

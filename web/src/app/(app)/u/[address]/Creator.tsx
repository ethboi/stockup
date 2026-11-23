"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { day, pct } from "@/lib/format";
import { toggleFollow, useFollows } from "@/lib/follows";
import { useFeed } from "@/lib/hooks";
import { TRIAL } from "@/lib/chain";
import { useLang } from "@/lib/i18n";
import { isExample, isTrialWallet } from "@/lib/names";
import { moveOf, records } from "@/lib/record";
import { hueStyle } from "@/lib/stocks";
import { useMe, useNames } from "@/lib/wallets";

/** Every clip a creator has posted, newest first, with whether they still hold. */
export function Creator() {
  const { t } = useLang();
  const nameOf = useNames();
  const { address } = useParams<{ address: string }>();
  const { data: feed, isLoading } = useFeed();
  const me = useMe();
  const isMe = !!me && me.toLowerCase() === address.toLowerCase();
  const followed = useFollows().includes(address.toLowerCase());

  const calls = (feed?.calls ?? []).filter((c) => c.creator.toLowerCase() === address.toLowerCase());
  const buyers = calls[0]?.creatorBuyers ?? 0;
  const holding = calls.filter((c) => c.open).length;
  const record = feed && calls.length ? records(calls, feed.stocks)[0] : null;
  const stockOf = (ticker: string) => feed?.stocks.find((s) => s.ticker === ticker);

  return (
    <div className="sheetpage">
      <div className="creator-head">
        <Avatar address={address} />
        <div>
          <h1 className="h1">{nameOf(address)}</h1>
          {isExample(address) && <p className="example-tag">{t("exampleCreator")}</p>}
          {isTrialWallet(address) && <p className="example-tag">{t("trialClip")}</p>}
          <div className="creator-stats">
            <span>
              <b>{calls.length}</b>
              {t("statClips")}
            </span>
            <span>
              <b>{holding}</b>
              {t("statHolding")}
            </span>
            <span>
              <b>{buyers}</b>
              {t("statBuyers")}
            </span>
          </div>
          {!isMe && !isTrialWallet(address) && (
            <button
              type="button"
              className={followed ? "btn follow-btn" : "btn btn-main follow-btn"}
              aria-pressed={followed}
              onClick={() => toggleFollow(address)}
            >
              {followed ? t("followingLabel") : t("follow")}
            </button>
          )}
        </div>
      </div>

      {/* How their stocks have done since they posted, as the rankings count it. */}
      {record && record.average !== null && (
        <p className="record">
          <b className={record.average >= 0 ? "lit-up" : "lit-down"}>{pct(record.average, 1)}</b>
          <span>
            {t("avgSince")}
            <br />
            {t("upOf", { up: record.up, n: record.counted })}
          </span>
        </p>
      )}

      {isLoading ? (
        <p className="lede">{t("loading")}</p>
      ) : calls.length === 0 ? (
        isMe ? (
          <>
            <p className="lede">{t("profileNone")}</p>
            <Link className="btn btn-main" href="/new">
              {t("postClip")}
            </Link>
          </>
        ) : (
          <p className="lede">{t("noCalls")}</p>
        )
      ) : (
        <div className="grid">
          {calls.map((c) => (
            <Link key={c.id} className="tile" href={`/c/${c.id}`} style={hueStyle(c.ticker)} data-sold={!c.open}>
              {/* The fragment asks the browser to show a frame from just after the start. */}
              {c.video && <video src={`${c.video}#t=0.6`} muted playsInline preload="metadata" />}
              {!c.open && <span className="tile-sold">{t("sold")}</span>}
              <span className="tile-text">
                <b>{c.ticker}</b>
                {c.postedAt > 0 && (
                  <>
                    <span>{day(c.postedAt)}</span>
                    <TileMove move={moveOf(c, stockOf(c.ticker))} />
                    <span>{c.buyers === 0 ? t("boughtNone") : t("boughtCount", { n: c.buyers })}</span>
                  </>
                )}
              </span>
            </Link>
          ))}
        </div>
      )}

      {isExample(address) && <p className="fine">{t(TRIAL ? "exampleNote" : "exampleNoteChain")}</p>}
    </div>
  );
}

/** How a clip's stock has moved since it was posted, on its tile. */
function TileMove({ move }: { move: number | null }) {
  const { t } = useLang();
  if (move === null) return null;
  return <span className={`tile-move ${move >= 0 ? "lit-up" : "lit-down"}`}>{t("sinceShort", { x: pct(move, 1) })}</span>;
}

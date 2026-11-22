"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { day } from "@/lib/format";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { isExample, isTrialWallet } from "@/lib/names";
import { hueStyle } from "@/lib/stocks";
import { useNames } from "@/lib/wallets";

/** Every clip a creator has posted, newest first, with whether they still hold. */
export function Creator() {
  const { t, lang } = useLang();
  const nameOf = useNames();
  const { address } = useParams<{ address: string }>();
  const { data: feed, isLoading } = useFeed();

  const calls = (feed?.calls ?? []).filter((c) => c.creator.toLowerCase() === address.toLowerCase());
  const buyers = calls[0]?.creatorBuyers ?? 0;
  const holding = calls.filter((c) => c.open).length;

  return (
    <div className="sheetpage">
      <div className="creator-head">
        <Avatar address={address} />
        <div>
          <h1 className="h1">{nameOf(address)}</h1>
          {isExample(address) && <p className="example-tag">{t("exampleClip")}</p>}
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
        </div>
      </div>

      {isLoading ? (
        <p className="lede">{t("loading")}</p>
      ) : calls.length === 0 ? (
        <p className="lede">{t("noCalls")}</p>
      ) : (
        <div className="grid">
          {calls.map((c) => (
            <Link key={c.id} className="tile" href={`/c/${c.id}`} style={hueStyle(c.ticker)} data-sold={!c.open}>
              {/* The fragment asks the browser to show a frame from just after the start. */}
              {c.video && <video src={`${c.video}#t=0.6`} muted playsInline preload="metadata" />}
              {!c.open && <span className="tile-sold">{t("sold")}</span>}
              <span className="tile-text">
                <b>{c.ticker}</b>
                {/* An example clip is on no chain: it has no date and no buyers to show. */}
                {c.postedAt > 0 && (
                  <>
                    <span>{day(c.postedAt, lang)}</span>
                    <span>{c.buyers === 0 ? t("boughtNone") : t("boughtCount", { n: c.buyers })}</span>
                  </>
                )}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

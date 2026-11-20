"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Seal } from "@/components/ink";
import { day, pct } from "@/lib/format";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { nameOf, sealOf } from "@/lib/names";
import { hueStyle } from "@/lib/stocks";

/** Every call a creator has made, newest first, with whether they still hold. */
export function Creator() {
  const { t, lang } = useLang();
  const { address } = useParams<{ address: string }>();
  const { data: feed, isLoading } = useFeed();

  const calls = (feed?.calls ?? []).filter((c) => c.creator.toLowerCase() === address.toLowerCase());
  const stocks = new Map((feed?.stocks ?? []).map((s) => [s.ticker, s]));
  const name = nameOf(address);
  const buyers = calls[0]?.creatorBuyers ?? 0;

  return (
    <div className="sheetpage">
      <div className="creator-head">
        <Seal text={sealOf(address)} />
        <div>
          <h1 className="h1">{t("creatorTitle", { name })}</h1>
          <p className="lede" style={{ margin: 0 }}>
            {buyers === 1 ? t("creatorBuyersOne") : t("creatorBuyers", { n: buyers })}
          </p>
        </div>
      </div>

      {isLoading ? (
        <p className="lede">{t("loading")}</p>
      ) : calls.length === 0 ? (
        <p className="lede">{t("noCalls")}</p>
      ) : (
        <ul className="rows">
          {calls.map((c) => {
            const stock = stocks.get(c.ticker);
            return (
              <li key={c.id} style={hueStyle(c.ticker)}>
                <Link className="row" href={`/c/${c.id}`}>
                  <span className="row-ticker">
                    {c.ticker}{" "}
                    <span className={c.open ? "pill" : "pill pill-sold"}>{c.open ? t("holding") : t("sold")}</span>
                  </span>
                  <span className="row-sub">{c.line}</span>
                  <span className="row-side">
                    <strong className={stock && stock.change >= 0 ? "up" : "down"}>
                      {stock ? pct(stock.change, 1) : ""}
                    </strong>
                    {t("calledOn", { date: day(c.postedAt, lang) })}
                    <br />
                    {c.buyers === 1 ? t("boughtCountOne") : t("boughtCount", { n: c.buyers })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

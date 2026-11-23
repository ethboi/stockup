"use client";

import Link from "next/link";
import { useState } from "react";
import { useConfig } from "wagmi";
import { useCards } from "@/lib/cards";
import { CARDS } from "@/lib/chain";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { collectCard, TradeError } from "@/lib/trade";
import type { CallView } from "@/lib/types";
import { useMe, useNames } from "@/lib/wallets";
import { CardIcon } from "./icons";

/**
 * The card of a call, as the visitor sees it: "Collect" while they may
 * collect it, its number once they have, and nothing otherwise. `look` is
 * "rail" beside the clip, or "button" on the receipt after a buy.
 */
export function CollectButton({ call, look }: { call: CallView; look: "rail" | "button" }) {
  const { t } = useLang();
  const config = useConfig();
  const me = useMe();
  const nameOf = useNames();
  // The same read for every clip on screen, so it goes out once.
  const { data: feed } = useFeed();
  const { cards, refetch } = useCards(me, feed?.calls);
  const card = cards.get(call.id);
  const [state, setState] = useState<{ at: "idle" | "working" | "failed" } | { at: "done"; edition: number }>({
    at: "idle",
  });

  if (!CARDS || !me) return null;
  // Right after a buy the read may not have caught up yet; the receipt offers the card anyway.
  const edition = state.at === "done" ? state.edition : (card?.edition ?? 0);
  const may = card?.canCollect || (look === "button" && !card?.edition);
  if (!edition && !may) return null;

  async function collect() {
    setState({ at: "working" });
    try {
      const { edition } = await collectCard(config, call.id);
      setState({ at: "done", edition });
      refetch();
    } catch (err) {
      setState({ at: "failed" });
      if (!(err instanceof TradeError && err.kind === "rejected")) console.error(err);
    }
  }

  if (look === "rail") {
    if (edition) {
      return (
        <Link className="rail-item rail-card" data-on="true" href="/cards">
          <span className="rail-ico">
            <CardIcon />
          </span>
          {t("cardNo", { n: edition })}
        </Link>
      );
    }
    return (
      <button type="button" className="rail-item rail-card" onClick={collect} disabled={state.at === "working"}>
        <span className="rail-ico">
          <CardIcon />
        </span>
        {state.at === "working" ? t("collecting") : t("collect")}
      </button>
    );
  }

  if (edition) {
    return (
      <p className="collect-done" role="status">
        <CardIcon /> {t("collectedToast", { n: edition, name: nameOf(call.creator), ticker: call.ticker })}
      </p>
    );
  }
  return (
    <>
      <button type="button" className="btn btn-main btn-card" onClick={collect} disabled={state.at === "working"}>
        <CardIcon /> {state.at === "working" ? t("collecting") : t("collectName", { name: nameOf(call.creator) })}
      </button>
      {state.at === "failed" && <p className="fine bad">{t("collectFailed")}</p>}
    </>
  );
}

"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConfig } from "wagmi";
import { VideoIcon } from "@/components/icons";
import { WalletSheet } from "@/components/Shell";
import { Studio } from "@/components/Studio";
import { TrialStart } from "@/components/TrialStart";
import { byteLength, usd } from "@/lib/format";
import { useHoldings } from "@/lib/holdings";
import { useFeed } from "@/lib/hooks";
import { TRIAL } from "@/lib/chain";
import { useLang } from "@/lib/i18n";
import { postCall, TradeError, uploadVideo } from "@/lib/trade";
import { trialPost } from "@/lib/trial";
import { useMe } from "@/lib/wallets";

const MAX_BYTES = 140;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
const MAX_SECONDS = 60;

type Picked = { file: File; url: string };

/** Post a call: pick a stock the wallet holds, add a video and a caption, get a link. */
export function NewCall() {
  const { t } = useLang();
  const config = useConfig();
  const queryClient = useQueryClient();
  const address = useMe();
  const wanted = useSearchParams().get("stock")?.toUpperCase();

  const { data: feed } = useFeed();
  const { holdings, isLoading, refetch } = useHoldings(address, feed?.stocks);

  const [pickedTicker, setTicker] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState<"upload" | "post" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<{ id: number; ticker: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Stocks the wallet holds any of, biggest holding first.
  const held = useMemo(() => holdings.filter((h) => h.balance > 0n).sort((a, b) => b.worth - a.worth), [holdings]);
  const canPost = (h: (typeof held)[number]) => h.balance >= h.floor && h.floor > 0n && h.openCall === 0;

  // Until one is picked: the stock the link asked for, or the first that can be posted.
  const first = held.find((h) => h.stock.ticker === wanted && canPost(h)) ?? held.find(canPost);
  const ticker = pickedTicker ?? first?.stock.ticker ?? null;

  // Let go of the preview when it is replaced or the page is left.
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);

  const chosen = held.find((h) => h.stock.ticker === ticker);
  const bytes = byteLength(line);
  const over = bytes > MAX_BYTES;
  const ready = !!chosen && canPost(chosen) && !!picked && line.trim().length > 0 && !over && !busy;

  function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > MAX_VIDEO_BYTES) return setError(t("videoTooBig"));

    // Read the length before accepting it.
    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      if (probe.duration > MAX_SECONDS + 0.5) {
        URL.revokeObjectURL(url);
        setError(t("videoTooLong"));
      } else setPicked({ file, url });
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      setError(t("videoBad"));
    };
    probe.src = url;
  }

  async function submit() {
    if (!chosen || !picked || !ready) return;
    setError(null);
    try {
      if (TRIAL) {
        // A trial clip goes no further than this browser.
        setBusy("post");
        const id = await trialPost({
          ticker: chosen.stock.ticker,
          line: line.trim(),
          file: picked.file,
          price: chosen.stock.price,
        });
        setPosted({ id, ticker: chosen.stock.ticker });
        return;
      }
      setBusy("upload");
      const video = await uploadVideo(picked.file);
      setBusy("post");
      const result = await postCall(config, { ticker: chosen.stock.ticker, video, line: line.trim() });
      setPosted({ id: result.callId, ticker: chosen.stock.ticker });
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      refetch();
    } catch (err) {
      const e = err as TradeError;
      setError(e.kind === "rejected" ? t("rejected") : e.kind === "upload" ? e.message : t("postFailed"));
    } finally {
      setBusy(null);
    }
  }

  if (posted && TRIAL) {
    return (
      <div className="sheetpage">
        <h1 className="h1">{t("trialPosted")}</h1>
        <p className="lede">{t("trialPostedHint", { ticker: posted.ticker })}</p>
        <div className="stack">
          <Link className="btn btn-main" href={`/c/${posted.id}`}>
            {t("viewClip")}
          </Link>
        </div>
      </div>
    );
  }

  if (posted) {
    const url = `${location.origin}/c/${posted.id}`;
    const tweet = `https://x.com/intent/post?${new URLSearchParams({ text: line.trim(), url })}`;
    return (
      <div className="sheetpage">
        <h1 className="h1">{t("posted")}</h1>
        <p className="lede">{t("postedHint", { ticker: posted.ticker })}</p>
        <div className="stack">
          <Link className="btn btn-main" href={`/c/${posted.id}`}>
            {t("viewClip")}
          </Link>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
              } catch {}
            }}
          >
            {copied ? t("copied") : t("copyLink")}
          </button>
          <a className="btn" href={tweet} target="_blank" rel="noreferrer">
            {t("shareX")}
          </a>
        </div>
        <p className="fine">{url}</p>
      </div>
    );
  }

  return (
    <div className="sheetpage">
      <h1 className="h1">{t("newTitle")}</h1>
      <p className="lede">{t("newIntro")}</p>

      {feed && !feed.canBuy ? (
        <p className="alert">{t("notHere")}</p>
      ) : !address && TRIAL ? (
        <TrialStart />
      ) : !address ? (
        <>
          <p className="lede">{t("newConnect")}</p>
          <button type="button" className="btn btn-main" onClick={() => setWalletOpen(true)}>
            {t("connect")}
          </button>
        </>
      ) : isLoading || !feed ? (
        <p className="lede">{t("loading")}</p>
      ) : held.length === 0 ? (
        <>
          <p className="alert">{t("noneHeld")}</p>
          <Link className="btn btn-main" href="/">
            {t("browse")}
          </Link>
        </>
      ) : (
        <>
          <fieldset className="field">
            <legend>{t("pickStock")}</legend>
            <div className="chips">
              {held.map((h) => (
                <button
                  key={h.stock.ticker}
                  type="button"
                  className="chip"
                  aria-pressed={h.stock.ticker === ticker}
                  disabled={!canPost(h)}
                  onClick={() => setTicker(h.stock.ticker)}
                >
                  {h.stock.ticker}
                  <small>
                    {h.openCall !== 0
                      ? t("alreadyOpen")
                      : h.balance < h.floor
                        ? t("needHold", { usd: "$10" })
                        : usd(h.worth)}
                  </small>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="line">{t("yourClip")}</label>
            <input
              ref={input}
              id="video"
              className="visually-hidden"
              type="file"
              aria-label={t("pickVideo")}
              accept="video/mp4,video/quicktime,video/webm"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {/* The video beside its caption, the way the two will sit in the feed. */}
            <div className="compose">
              <div className="pick">
                {picked ? (
                  <>
                    <video src={picked.url} autoPlay loop muted playsInline />
                    <button type="button" className="pick-change" onClick={() => input.current?.click()}>
                      {t("changeVideo")}
                    </button>
                  </>
                ) : (
                  <button type="button" className="pick-ask" onClick={() => input.current?.click()}>
                    <VideoIcon />
                    {t("addVideo")}
                  </button>
                )}
              </div>
              <div className="compose-text">
                <textarea
                  id="line"
                  className="textarea"
                  value={line}
                  placeholder={t("linePlaceholder")}
                  onChange={(e) => setLine(e.target.value.replace(/\n/g, " "))}
                />
                <p className="counter" data-over={over}>
                  {over ? t("lineOver", { n: bytes - MAX_BYTES }) : t("lineLeft", { n: MAX_BYTES - bytes })}
                </p>
              </div>
            </div>
            <p className="fine">{t("videoHint")}</p>
            {chosen && canPost(chosen) && (
              <button type="button" className="btn pick-ai" onClick={() => setStudioOpen(true)}>
                {picked ? "Make a different one with AI" : "Don't want to film? Make it with AI"}
              </button>
            )}
          </div>

          {error && <p className="alert">{error}</p>}

          <button type="button" className="btn btn-main" disabled={!ready} onClick={submit}>
            {busy === "upload" ? t("uploading") : busy === "post" ? t("posting") : t("postCall")}
          </button>
          <p className="fine">{TRIAL ? t("trialPostNote") : t("cantEdit")}</p>
        </>
      )}

      {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}
      {studioOpen && chosen && (
        <Studio
          stock={chosen.stock}
          onClose={() => setStudioOpen(false)}
          onUse={(file) => {
            setPicked({ file, url: URL.createObjectURL(file) });
            setStudioOpen(false);
          }}
        />
      )}
    </div>
  );
}

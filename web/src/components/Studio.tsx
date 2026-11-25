"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { useCandles } from "@/lib/hooks";
import { PRESENTERS, type Presenter } from "@/lib/studio/presenters";
import { canRecord, clipLength, recordClip } from "@/lib/studio/render";
import { checkScript, suggestScripts } from "@/lib/studio/scripts";
import { speak } from "@/lib/studio/voice";
import type { StockView } from "@/lib/types";

type Stage =
  | { kind: "edit" }
  | { kind: "voice"; loading: number | null }
  | { kind: "recording"; done: number }
  | { kind: "done"; file: File; url: string };

function loadPicture(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The presenter's picture did not load."));
    img.src = src;
  });
}

/** The page's own typeface, loaded, for drawing on the canvas. */
async function pageFont(): Promise<string> {
  const family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  await Promise.all([document.fonts.load(`800 58px ${family}`), document.fonts.load(`600 30px ${family}`)]).catch(() => {});
  return family;
}

/**
 * Make a clip with an AI presenter instead of filming yourself: pick a
 * presenter, pick or write what they say, and the clip is made here in the
 * browser, ready to post like any other video.
 */
export function Studio({ stock, onUse, onClose }: { stock: StockView; onUse: (file: File) => void; onClose: () => void }) {
  const { data: candles } = useCandles(stock.ticker);
  const [presenter, setPresenter] = useState<Presenter>(PRESENTERS[0]);
  // What the creator picked or wrote; until then, the presenter's first idea.
  const [own, setOwn] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [music, setMusic] = useState(true);
  const [stage, setStage] = useState<Stage>({ kind: "edit" });
  const [error, setError] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const abort = useRef<AbortController | null>(null);
  const supported = useMemo(() => (typeof window === "undefined" ? true : canRecord()), []);

  const numbers = useMemo(
    () => ({ ticker: stock.ticker, name: stock.name, price: stock.price / (stock.multiplier || 1), change: stock.change, candles: candles ?? [] }),
    [stock, candles],
  );
  const ideas = useMemo(() => suggestScripts(presenter.style, numbers), [presenter, numbers]);

  const script = own ?? ideas[0];

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => void (stage.kind === "done" && URL.revokeObjectURL(stage.url)), [stage]);

  const problem = checkScript(script);
  const busy = stage.kind === "voice" || stage.kind === "recording";
  const seconds = Math.round(clipLength(script, null));

  async function make() {
    if (problem || busy) return;
    setError(null);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const [picture, font] = await Promise.all([loadPicture(presenter.picture), pageFont()]);
      let voice: AudioBuffer | null = null;
      if (voiceOn) {
        setStage({ kind: "voice", loading: null });
        voice = await speak(script, presenter.voice, (loading) => setStage({ kind: "voice", loading }));
      }
      if (controller.signal.aborted) return;
      setStage({ kind: "recording", done: 0 });
      const file = await recordClip(
        canvas.current!,
        { picture, presenter: presenter.name, ticker: stock.ticker, name: stock.name, price: numbers.price, change: stock.change, candles: numbers.candles, script, voice, music, accent: presenter.accent, font },
        (done) => setStage({ kind: "recording", done }),
        controller.signal,
      );
      setStage({ kind: "done", file, url: URL.createObjectURL(file) });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      console.error("studio", err);
      setError(voiceOn ? "The clip could not be made. Try again, or turn the voice off." : "The clip could not be made. Try again.");
      setStage({ kind: "edit" });
    }
  }

  return (
    <div className="scrim" onClick={busy ? undefined : onClose}>
      <div className="sheet studio" role="dialog" aria-modal="true" aria-label="Make a clip with an AI presenter" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">Make it with AI</h2>
            <p className="sheet-sub">An AI presenter talks about your {stock.ticker}. The clip says it was made with AI.</p>
          </div>
          <button
            type="button"
            className="x"
            onClick={() => {
              abort.current?.abort();
              onClose();
            }}
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        {!supported ? (
          <p className="alert">This browser cannot record video. Try Chrome, or Safari 17 or later.</p>
        ) : stage.kind === "done" ? (
          <div className="studio-done">
            <video src={stage.url} controls autoPlay playsInline className="studio-video" />
            <div className="stack">
              <button type="button" className="btn btn-main" onClick={() => onUse(stage.file)}>
                Use this clip
              </button>
              <button type="button" className="btn" onClick={() => setStage({ kind: "edit" })}>
                Change it
              </button>
            </div>
          </div>
        ) : (
          <>
            <fieldset className="field" disabled={busy}>
              <legend>Presenter</legend>
              <div className="presenters">
                {PRESENTERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="presenter"
                    aria-pressed={p.id === presenter.id}
                    onClick={() => {
                      setPresenter(p);
                      setOwn(null);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.picture} alt="" loading="lazy" />
                    <span className="presenter-name">{p.name}</span>
                    <small>{p.blurb}</small>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="field">
              <label htmlFor="script">What {presenter.name} says</label>
              <div className="ideas" role="group" aria-label="Ideas">
                {ideas.map((idea, i) => (
                  <button
                    key={i}
                    type="button"
                    className="chip"
                    disabled={busy}
                    aria-pressed={script === idea}
                    onClick={() => {
                      setOwn(idea);
                    }}
                  >
                    Idea {i + 1}
                  </button>
                ))}
              </div>
              <textarea
                id="script"
                className="textarea"
                rows={5}
                value={script}
                disabled={busy}
                onChange={(e) => {
                  setOwn(e.target.value.replace(/\n/g, " "));
                }}
              />
              <p className="counter" data-over={!!problem && script.length > 0}>
                {problem ?? `About ${seconds} seconds`}
              </p>
            </div>

            <div className="toggles">
              <label className="toggle">
                <input type="checkbox" checked={voiceOn} disabled={busy} onChange={(e) => setVoiceOn(e.target.checked)} />
                Voice
              </label>
              <label className="toggle">
                <input type="checkbox" checked={music} disabled={busy} onChange={(e) => setMusic(e.target.checked)} />
                Music
              </label>
            </div>

            {error && <p className="alert">{error}</p>}

            <div className="studio-stage" hidden={stage.kind !== "recording"}>
              <canvas ref={canvas} className="studio-video" />
            </div>

            <button type="button" className="btn btn-main" disabled={!!problem || busy} onClick={make}>
              {stage.kind === "voice"
                ? stage.loading !== null && stage.loading < 1
                  ? `Getting the voice ready ${Math.round(stage.loading * 100)}%`
                  : "Recording the voice…"
                : stage.kind === "recording"
                  ? `Making the clip ${Math.round(stage.done * 100)}%`
                  : "Make the clip"}
            </button>
            <p className="fine">
              Made here in your browser, free. The first time, the voice takes a minute to download. Numbers in the
              ideas come from the live price.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

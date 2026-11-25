"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { useCandles } from "@/lib/hooks";
import { PRESENTERS, type Layers, type Presenter } from "@/lib/studio/presenters";
import { canRecord, clipLength, recordClip, type Puppet } from "@/lib/studio/render";
import { checkScript, suggestScripts } from "@/lib/studio/scripts";
import { speak } from "@/lib/studio/voice";
import type { StockView } from "@/lib/types";

type Stage =
  | { kind: "edit" }
  | { kind: "voice"; loading: number | null }
  | { kind: "recording"; done: number }
  | { kind: "done"; file: File; url: string };

const MINE = "popching.presenters";

function loadPicture(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The presenter's picture did not load."));
    img.src = src;
  });
}

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

async function loadPuppet(svg: Layers): Promise<Puppet> {
  const keys = ["body", "eyesOpen", "eyesClosed", "mouthClosed", "mouthOpen", "mouthWide"] as const;
  const images = await Promise.all(keys.map((k) => loadPicture(svgUrl(svg[k]))));
  return Object.fromEntries(keys.map((k, i) => [k, images[i]])) as Puppet;
}

/** The page's own typeface, loaded, for drawing on the canvas. */
async function pageFont(): Promise<string> {
  const family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  await Promise.all([document.fonts.load(`800 58px ${family}`), document.fonts.load(`600 30px ${family}`)]).catch(() => {});
  return family;
}

/** Presenters this browser has had drawn, kept here so they can be used again. */
function readMine(): Presenter[] {
  try {
    const list = JSON.parse(localStorage.getItem(MINE) ?? "[]");
    return Array.isArray(list) ? list.filter((p) => p?.svg?.body) : [];
  } catch {
    return [];
  }
}
function saveMine(list: Presenter[]) {
  try {
    localStorage.setItem(MINE, JSON.stringify(list.slice(0, 8)));
  } catch {}
}

async function ask<T>(body: object): Promise<T> {
  const res = await fetch("/api/studio", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Claude did not answer. Try again.");
  return data as T;
}

/** A presenter's face for the picker: a photo, or the drawn layers stacked. */
function Face({ p }: { p: Presenter }) {
  if (!p.svg) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.picture} alt="" loading="lazy" />;
  }
  return (
    <>
      {/* eslint-disable @next/next/no-img-element */}
      <img src={svgUrl(p.svg.body)} alt="" />
      <img src={svgUrl(p.svg.eyesOpen)} alt="" />
      <img src={svgUrl(p.svg.mouthClosed)} alt="" />
      {/* eslint-enable @next/next/no-img-element */}
    </>
  );
}

/**
 * Make a clip with an AI presenter instead of filming yourself: pick a
 * presenter or describe a new one for Claude to draw, pick or write what they
 * say, and the clip is made here in the browser, ready to post like any other
 * video.
 */
export function Studio({ stock, onUse, onClose }: { stock: StockView; onUse: (file: File) => void; onClose: () => void }) {
  const { data: candles } = useCandles(stock.ticker);
  const [mine, setMine] = useState<Presenter[]>(() => (typeof window === "undefined" ? [] : readMine()));
  const [presenter, setPresenter] = useState<Presenter>(() => mine[0] ?? PRESENTERS[0]);
  // What the creator picked or wrote; until then, the presenter's first idea.
  const [own, setOwn] = useState<string | null>(null);
  // Scripts Claude wrote, by presenter and stock.
  const [written, setWritten] = useState<Record<string, string[]>>({});
  const [writing, setWriting] = useState(false);
  const [describing, setDescribing] = useState(false);
  const [description, setDescription] = useState("");
  const [drawing, setDrawing] = useState(false);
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
  const key = `${presenter.id}:${stock.ticker}`;
  const ideas = useMemo(
    () => written[key] ?? suggestScripts(presenter.style, numbers),
    [written, key, presenter, numbers],
  );
  const script = own ?? ideas[0];

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => void (stage.kind === "done" && URL.revokeObjectURL(stage.url)), [stage]);

  const problem = checkScript(script);
  const busy = stage.kind === "voice" || stage.kind === "recording" || drawing;
  const seconds = Math.round(clipLength(script, null));

  function choose(p: Presenter) {
    setPresenter(p);
    setOwn(null);
    setDescribing(false);
  }

  async function writeWithClaude() {
    setError(null);
    setWriting(true);
    try {
      const { scripts } = await ask<{ scripts: string[] }>({
        kind: "scripts",
        ticker: stock.ticker,
        ...(presenter.svg ? { persona: `${presenter.name}: ${presenter.blurb}. ${presenter.persona}` } : { presenter: presenter.id }),
      });
      setWritten((w) => ({ ...w, [key]: scripts }));
      setOwn(scripts[0]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setWriting(false);
    }
  }

  async function draw() {
    setError(null);
    setDrawing(true);
    try {
      const { character: c } = await ask<{
        character: Layers & { name: string; blurb: string; persona: string; voice: string; accent: string; scripts: string[] };
      }>({ kind: "character", ticker: stock.ticker, description });
      const made: Presenter = {
        id: `mine-${Date.now().toString(36)}`,
        name: c.name,
        picture: "",
        voice: c.voice,
        style: "dry",
        accent: /^#[0-9a-f]{6}$/i.test(c.accent) ? c.accent : "#9ae8ff",
        blurb: c.blurb,
        persona: c.persona,
        svg: { body: c.body, eyesOpen: c.eyesOpen, eyesClosed: c.eyesClosed, mouthClosed: c.mouthClosed, mouthOpen: c.mouthOpen, mouthWide: c.mouthWide },
      };
      const list = [made, ...mine];
      setMine(list);
      saveMine(list);
      if (c.scripts.length) setWritten((w) => ({ ...w, [`${made.id}:${stock.ticker}`]: c.scripts }));
      choose(made);
      setDescription("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDrawing(false);
    }
  }

  async function make() {
    if (problem || busy) return;
    setError(null);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const [puppet, font] = await Promise.all([presenter.svg ? loadPuppet(presenter.svg) : null, pageFont()]);
      const picture = puppet ? puppet.body : await loadPicture(presenter.picture);
      let voice: AudioBuffer | null = null;
      if (voiceOn) {
        setStage({ kind: "voice", loading: null });
        voice = await speak(script, presenter.voice, (loading) => setStage({ kind: "voice", loading }));
      }
      if (controller.signal.aborted) return;
      setStage({ kind: "recording", done: 0 });
      const file = await recordClip(
        canvas.current!,
        {
          picture,
          puppet: puppet ?? undefined,
          presenter: presenter.name,
          ticker: stock.ticker,
          name: stock.name,
          price: numbers.price,
          change: stock.change,
          candles: numbers.candles,
          script,
          voice,
          music,
          accent: presenter.accent,
          font,
        },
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

  const all = [...mine, ...PRESENTERS];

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
                <button
                  type="button"
                  className="presenter presenter-new"
                  aria-pressed={describing}
                  onClick={() => setDescribing(true)}
                >
                  <span className="presenter-plus" aria-hidden="true">
                    +
                  </span>
                  <span className="presenter-name">Create your own</span>
                  <small>Describe them, Claude draws them</small>
                </button>
                {all.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="presenter"
                    aria-pressed={!describing && p.id === presenter.id}
                    onClick={() => choose(p)}
                  >
                    <Face p={p} />
                    <span className="presenter-name">{p.name}</span>
                    <small>{p.blurb}</small>
                  </button>
                ))}
              </div>
            </fieldset>

            {describing ? (
              <div className="field">
                <label htmlFor="describe">Describe your presenter</label>
                <textarea
                  id="describe"
                  className="textarea"
                  rows={3}
                  maxLength={400}
                  value={description}
                  disabled={drawing}
                  placeholder="A grumpy robot cat in a tiny suit who thinks every chart is a personal insult"
                  onChange={(e) => setDescription(e.target.value)}
                />
                {error && <p className="alert">{error}</p>}
                <button
                  type="button"
                  className="btn btn-main"
                  disabled={drawing || description.trim().length < 8}
                  onClick={draw}
                  style={{ marginTop: 12 }}
                >
                  {drawing ? "Claude is drawing them… about a minute" : "Draw my presenter"}
                </button>
                <p className="fine">
                  An original cartoon character, with a voice and their own way of talking. No real people or famous
                  characters.
                </p>
              </div>
            ) : (
              <>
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
                        onClick={() => setOwn(idea)}
                      >
                        Idea {i + 1}
                      </button>
                    ))}
                    <button type="button" className="chip chip-claude" disabled={busy || writing} onClick={writeWithClaude}>
                      {writing ? "Writing…" : written[key] ? "New ones" : "Write with Claude"}
                    </button>
                  </div>
                  <textarea
                    id="script"
                    className="textarea"
                    rows={5}
                    value={script}
                    disabled={busy}
                    onChange={(e) => setOwn(e.target.value.replace(/\n/g, " "))}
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
                  The clip is made here in your browser. The first time, the voice takes a minute to download. Numbers
                  in the scripts come from the live price.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { Layers, Presenter } from "@/lib/studio/presenters";
import { ART_STYLES } from "@/lib/studio/styles";

type Concept = { name: string; hook: string; look: string; persona: string; voice: string };
type Drawn = Layers & { name: string; blurb: string; persona: string; voice: string; accent: string; scripts: string[] };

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

/**
 * A new presenter in three steps: pick an art style, pick one of the
 * characters Claude suggests for it (or give your own idea and pick from its
 * takes on that), and Claude draws them, with their voice and three scripts.
 */
export function CreatePresenter({
  ticker,
  onMade,
  onBusy,
}: {
  ticker: string;
  onMade: (p: Presenter, scripts: string[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [style, setStyle] = useState(ART_STYLES[0].id);
  const [idea, setIdea] = useState("");
  const [cast, setCast] = useState<Concept[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [picked, setPicked] = useState<Concept | null>(null);
  const [state, setState] = useState<"idle" | "suggesting" | "drawing">("idle");
  const [error, setError] = useState<string | null>(null);

  async function suggest(more: boolean) {
    setError(null);
    setState("suggesting");
    try {
      const { characters } = await ask<{ characters: Concept[] }>({
        kind: "suggest",
        style,
        idea: idea.trim(),
        avoid: more ? seen : [],
      });
      setCast(characters);
      setSeen((s) => [...(more ? s : []), ...characters.map((c) => c.name)]);
      setPicked(characters[0] ?? null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setState("idle");
    }
  }

  async function draw() {
    if (!picked) return;
    setError(null);
    setState("drawing");
    onBusy(true);
    try {
      const { character: c } = await ask<{ character: Drawn }>({ kind: "character", ticker, style, concept: picked });
      onMade(
        {
          id: `mine-${Date.now().toString(36)}`,
          name: c.name,
          picture: "",
          voice: c.voice,
          style: "dry",
          accent: /^#[0-9a-f]{6}$/i.test(c.accent) ? c.accent : "#9ae8ff",
          blurb: c.blurb,
          persona: c.persona,
          svg: {
            body: c.body,
            eyesOpen: c.eyesOpen,
            eyesClosed: c.eyesClosed,
            mouthClosed: c.mouthClosed,
            mouthOpen: c.mouthOpen,
            mouthWide: c.mouthWide,
          },
        },
        c.scripts,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setState("idle");
      onBusy(false);
    }
  }

  const busy = state !== "idle";

  return (
    <div className="create">
      <fieldset className="field" disabled={busy}>
        <legend>1. Pick a style</legend>
        <div className="art-styles">
          {ART_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              className="art-style"
              aria-pressed={s.id === style}
              onClick={() => {
                setStyle(s.id);
                setCast([]);
                setSeen([]);
                setPicked(null);
              }}
            >
              <span className="art-swatch" style={{ background: `linear-gradient(135deg, ${s.swatch[0]}, ${s.swatch[1]})` }} />
              <span className="art-name">{s.label}</span>
              <small>{s.blurb}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="idea">2. Get some characters</label>
        <input
          id="idea"
          className="input"
          value={idea}
          maxLength={300}
          disabled={busy}
          placeholder="Optional: your own idea, like a retired stunt pilot"
          onChange={(e) => setIdea(e.target.value)}
        />
        <button type="button" className="btn" disabled={busy} onClick={() => suggest(false)} style={{ marginTop: 10 }}>
          {state === "suggesting" ? "Claude is casting…" : cast.length ? "Start again" : "Suggest characters"}
        </button>
      </div>

      {cast.length > 0 && (
        <fieldset className="field" disabled={busy}>
          <legend>3. Pick one</legend>
          <div className="cast">
            {cast.map((c) => (
              <button key={c.name} type="button" className="cast-card" aria-pressed={picked?.name === c.name} onClick={() => setPicked(c)}>
                <span className="cast-name">{c.name}</span>
                <span className="cast-hook">{c.hook}</span>
                {picked?.name === c.name && <small className="cast-look">{c.look}</small>}
              </button>
            ))}
          </div>
          <button type="button" className="chip" disabled={busy} onClick={() => suggest(true)} style={{ marginTop: 8 }}>
            Suggest more
          </button>
        </fieldset>
      )}

      {error && <p className="alert">{error}</p>}

      {picked && (
        <>
          <button type="button" className="btn btn-main" disabled={busy} onClick={draw}>
            {state === "drawing" ? `Claude is painting ${picked.name}… a few minutes` : `Draw ${picked.name}`}
          </button>
          <p className="fine">
            {state === "drawing"
              ? "Keep this open. They'll appear in your presenters when they're done."
              : "An original character, painted in your style, with a voice and lines of their own."}
          </p>
        </>
      )}
    </div>
  );
}

/// <reference lib="webworker" />
/**
 * Speaks a script with Kokoro, an open speech model that runs in the browser.
 * It runs here, off the page's main thread, so the page stays responsive
 * while the model loads (about 90 MB the first time, then from the cache).
 */
import { KokoroTTS } from "kokoro-js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let loading: Promise<KokoroTTS> | null = null;

type Ask = { id: number; text: string; voice: string };

self.onmessage = async (e: MessageEvent<Ask>) => {
  const { id, text, voice } = e.data;
  try {
    loading ??= KokoroTTS.from_pretrained(MODEL, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p: { status: string; progress?: number; file?: string }) => {
        if (p.status === "progress" && p.file?.endsWith(".onnx")) self.postMessage({ id, loading: (p.progress ?? 0) / 100 });
      },
    });
    const tts = await loading;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const audio = await tts.generate(text, { voice: voice as any });
    const samples = audio.audio as Float32Array;
    self.postMessage({ id, samples, rate: audio.sampling_rate }, [samples.buffer]);
  } catch (err) {
    loading = null;
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};

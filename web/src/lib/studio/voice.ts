/**
 * The presenter's voice, made in the browser (see tts.worker.ts). Nothing is
 * sent anywhere and nothing is paid for.
 */

let worker: Worker | null = null;
let next = 1;

function getWorker(): Worker {
  worker ??= new Worker(new URL("./tts.worker.ts", import.meta.url), { type: "module" });
  return worker;
}

/** Says `text` in `voice`. `onLoading` gets 0 to 1 while the model downloads the first time. */
export function speak(text: string, voice: string, onLoading?: (done: number) => void): Promise<AudioBuffer> {
  const w = getWorker();
  const id = next++;
  return new Promise((resolve, reject) => {
    const onMessage = (e: MessageEvent) => {
      const m = e.data as { id: number; loading?: number; samples?: Float32Array; rate?: number; error?: string };
      if (m.id !== id) return;
      if (m.loading !== undefined) return onLoading?.(m.loading);
      w.removeEventListener("message", onMessage);
      if (m.error || !m.samples || !m.rate) return reject(new Error(m.error ?? "No voice came back"));
      const buffer = new AudioBuffer({ length: m.samples.length, sampleRate: m.rate, numberOfChannels: 1 });
      buffer.copyToChannel(m.samples as Float32Array<ArrayBuffer>, 0);
      resolve(buffer);
    };
    w.addEventListener("message", onMessage);
    w.postMessage({ id, text, voice });
  });
}

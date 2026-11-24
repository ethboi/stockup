/**
 * Makes the example creators' talking videos from the prompts in people.json.
 *
 * It drives the render engine of the Returns Desk studio (another project on
 * this machine): a rented RunPod machine running ComfyUI with MiniMax H3. That
 * engine switches the machine on, sends each clip's two pictures and prompt,
 * saves the finished clip and switches the machine off, with its own limits
 * on time. This costs money on the RunPod account whose key that project
 * holds, so it is only for a person who means to spend it.
 *
 *   node render-videos.cjs pods          list the machines on the account
 *   node render-videos.cjs dry           every step with a pretend machine, at no cost
 *   node render-videos.cjs run [ids...]  render (all six, or the ids given), one take each
 *
 * STUDIO   the studio folder            (default /home/m/dev/returns-desk)
 * PICTURES the creators' pictures, PNG  (default the notes folder below)
 * OUT      where clips and the queue go
 */
const fs = require("node:fs");
const path = require("node:path");

const STUDIO = process.env.STUDIO || "/home/m/dev/returns-desk";
const PICTURES = process.env.PICTURES || "/home/m/dev/research_notes/PopChing people";
const OUT = process.env.OUT || path.join(PICTURES, "render");
const people = require("./people.json");

const engine = require(path.join(STUDIO, "studio/render.js"));
const runpod = require(path.join(STUDIO, "studio/runpod.js"));

// The key is read from the studio's own .env and handed to the engine. It is never printed.
const env = engine.parseEnv(fs.readFileSync(path.join(STUDIO, ".env"), "utf8"));
process.env.RUNPOD_API_KEY = env.RUNPOD_API_KEY;
delete process.env.RUNPOD_POD_ID; // always a machine of our own, never one another run is using

const theirs = JSON.parse(fs.readFileSync(path.join(STUDIO, "project.json"), "utf8")).render;
const project = {
  style: "",
  reference: Object.keys(people.people).flatMap((who) =>
    ["selfie", "face"].map((kind) => ({ id: `${who}-${kind}`, title: `${who} ${kind}`, file: `${who}-${kind}.png` })),
  ),
  episodes: [
    {
      id: "popching",
      title: "PopChing example clips",
      shots: people.clips.map((c, i) => ({ id: i + 1, seconds: c.seconds, shot: c.id, prompt: c.prompt, refs: c.refs })),
    },
  ],
  render: { ...theirs, podName: "popching-render", takesPerShot: 1, maxSessionMinutes: Number(process.env.MAX_MINUTES || 100), clipTimeoutMinutes: 25, endAction: "terminate" },
};

const writeAtomic = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", text);
  fs.renameSync(file + ".tmp", file);
};
const stamp = () => new Date().toISOString().slice(11, 19);

async function pods() {
  const list = await runpod.client(env.RUNPOD_API_KEY).list();
  return list.map((p) => ({ id: p.id, name: p.name, status: p.desiredStatus || p.status }));
}

async function main() {
  const [mode, ...only] = process.argv.slice(2);
  if (mode === "pods") return console.log(JSON.stringify(await pods()));
  if (mode !== "run" && mode !== "dry") return console.log("usage: node render-videos.cjs pods | dry | run [ids...]");
  const dryRun = mode === "dry"; // every step with a pretend machine: nothing rented, nothing charged

  const running = dryRun ? [] : (await pods()).filter((p) => /RUNNING|STARTING|PROVISIONING/.test(String(p.status)));
  if (running.length) {
    console.log(`${stamp()} another machine is on (${running.map((p) => p.name).join(", ")}). Not starting, so the two do not get in each other's way.`);
    process.exitCode = 2;
    return;
  }

  const render = engine.create({
    root: OUT,
    refDir: PICTURES,
    clipsDir: path.join(OUT, "clips"),
    workflowsDir: path.join(STUDIO, "studio/workflows"),
    readProject: () => JSON.parse(JSON.stringify(project)),
    writeAtomic,
    log: (line) => console.log(stamp(), line),
  });
  const stop = async () => { try { await render.shutdown(); } finally { process.exit(1); } };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  const wanted = project.episodes[0].shots.filter((s) => !only.length || only.includes(s.shot));
  const fake = (method, pathname, body) =>
    new Promise((resolve, reject) => {
      const res = {};
      render
        .handle({ method }, res, new URL("http://local" + pathname), {
          json: (_r, code, data) => resolve({ code, data }),
          fail: (_r, code, message) => reject(new Error(`${code} ${message}`)),
          readBody: async () => Buffer.from(JSON.stringify(body ?? {})),
        })
        .catch(reject);
    });

  // "clear" only drops finished clips; clips left queued by an earlier run that
  // stopped early would be made again beside the new ones, so those go too.
  await fake("POST", "/api/render/clear");
  for (const j of render.status().jobs || []) {
    if (j.state === "queued") await fake("POST", "/api/render/remove", { id: j.id });
  }
  await fake("POST", "/api/render/queue", { episode: "popching", items: wanted.map((s) => ({ shot: s.id, takes: 1 })) });
  await fake("POST", "/api/render/start", { confirm: true, dryRun });
  console.log(`${stamp()} started: ${wanted.map((s) => s.shot).join(", ")}`);

  let last = "";
  let stopping = false;
  for (;;) {
    await new Promise((r) => setTimeout(r, 15000));
    const s = render.status();
    const jobs = (s.jobs || []).map((j) => `${project.episodes[0].shots.find((x) => x.id === j.shot)?.shot}:${j.state}`).join(" ");
    const line = `${s.session?.phase ?? ""} | ${jobs}`;
    if (line !== last) console.log(stamp(), line);
    last = line;
    // The engine keeps the machine on for a while in case more clips are added.
    // Nothing more is coming from here, so it is switched off as soon as the list is done.
    const open = (s.jobs || []).some((j) => ["queued", "uploading", "running", "downloading"].includes(j.state));
    if (!open && s.session && s.session.state !== "ended" && !stopping) {
      stopping = true;
      console.log(stamp(), "all clips done: switching the machine off");
      await fake("POST", "/api/render/stop-pod").catch((err) => console.log(stamp(), "stop failed:", err.message));
    }
    if (!s.session || s.session.state === "ended") {
      console.log(stamp(), "ended:", s.session?.reason, s.session?.message ?? "", "machine off:", s.session?.podOff);
      break;
    }
  }
  if (!dryRun) console.log(JSON.stringify(await pods()));
}

main().catch((err) => {
  console.error(stamp(), "failed:", String(err.message || err).slice(0, 400));
  process.exitCode = 1;
});

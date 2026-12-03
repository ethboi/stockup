// The example creators and their clips, and the prompts that make them.
//
// These people are invented. The clips are made with AI and are shown in the
// app as examples, marked as such. Nothing here depicts a real person.
//
// The video prompts follow the six-section format MiniMax publishes for H3
// reference-to-video: each creator is one subject built from two pictures
// (the selfie frame first, then the face close-up).
//
//   node build.cjs      writes people.json beside this file
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const LOOK =
  "The target video is a photorealistic vertical 9:16 selfie video shot on the front camera of a phone held at arm's length, with slight wide-angle distortion, natural skin texture, small handheld movement and ordinary phone-video sharpness. There are no subtitles, captions, logos or on-screen text.";

const PEOPLE = {
  aoi: {
    name: "Aoi",
    who: "a strikingly pretty Japanese woman of 26 with a sleek black bob, round thin-rimmed glasses, clear skin and a calm, dry half-smile, in an oversized grey hoodie",
    place: "at her desk at night, two monitors glowing soft blue out of focus behind her and a small desk lamp to one side",
    voice: "in a calm, dry young female voice, a clear mezzo, matter-of-fact and unhurried",
    sound: "A computer fan hums quietly and a mechanical keyboard clicks once somewhere off-screen.",
  },
  ren: {
    name: "Ren",
    who: "a handsome man of 34 with short dark hair, light stubble, a strong jaw and warm, friendly eyes, in a navy overshirt over a white T-shirt",
    place: "in a small kitchen in soft morning window light, a kettle and a shelf of mugs out of focus behind him, a coffee mug in his free hand",
    voice: "in a warm, low male voice, a relaxed baritone, friendly and a little amused",
    sound: "A fridge hums low, a spoon clinks against a mug and a bird sings faintly outside the window.",
  },
  maya: {
    name: "Maya",
    who: "a beautiful woman of 22 with loose dark curls, glowing brown skin, a small gold nose stud and a quick, bright smile, in a faded denim jacket over a striped top with white earbuds in",
    place: "in a window seat on a moving tram in the late afternoon, the city sliding past out of focus behind her and low sun on her face",
    voice: "in a quick, bright young female voice, a light soprano, lively and confident",
    sound: "The tram rumbles steadily over its rails, a door chime sounds once and a few passengers murmur far off.",
  },
  leo: {
    name: "Leo",
    who: "a good-looking man of 29 with a short fade haircut, a neat beard, bright eyes and an easy grin, in a black T-shirt with a large gaming headset resting round his neck",
    place: "in a dim room lit by purple and teal LED strips, a gaming chair behind him and a wide monitor glowing out of focus",
    voice: "in an energetic male voice, a bright tenor, fast and enthusiastic",
    sound: "A desktop computer's fans whirr softly and a game menu plays a faint looping tone in the background.",
  },
  sofia: {
    name: "Sofia",
    who: "an elegant, beautiful woman of 41 with shoulder-length chestnut hair, light freckles, green eyes and a steady, level gaze, in a camel wool coat and a cream scarf",
    place: "walking along a tree-lined city street on a bright cold morning, shopfronts and parked bicycles out of focus behind her, her breath just visible",
    voice: "in a steady, assured female voice, a warm alto, measured and plain-spoken",
    sound: "Her footsteps tap on the pavement, a bicycle bell rings once and traffic passes softly in the distance.",
  },
  kenji: {
    name: "Kenji",
    who: "a distinguished, handsome man of 58 with cropped grey hair, deep laugh lines and reading glasses pushed up on his forehead, in a worn canvas work apron over a checked flannel shirt",
    place: "in a small woodworking shop under warm overhead lights, hand tools hanging on a pegboard and wood shavings on the bench out of focus behind him",
    voice: "in a gravelly older male voice, a slow, kindly bass, with dry humour",
    sound: "A radio plays very quietly from a shelf, wood creaks and a clamp is set down on the bench with a soft knock.",
  },
};

// `line` is the caption the call carries on chain. `says` is what is spoken.
// `ago`, `band`, `buyers` and `soldAgo` are made-up history the example clips show
// while the app runs with nothing on chain (hours, dollars held, wallets, hours).
const CLIPS = [
  { id: "nvda", ago: 70, band: 1000, buyers: 37, by: "aoi", ticker: "NVDA", seconds: 9, sold: false,
    line: "Holding through every dip. The chips are still sold out.",
    says: "Everyone keeps asking when I'm selling Nvidia. I'm not. The chips are sold out for a year. I'm holding through every dip.",
    does: "She looks straight into the lens, shakes her head once, slowly, at the second sentence, and ends with a small shrug and the hint of a smile." },
  { id: "sndk", ago: 30, band: 100, buyers: 12, by: "ren", ticker: "SNDK", seconds: 9, sold: false,
    line: "Eight for one split lands tomorrow. I am not selling a share.",
    says: "Sandisk splits eight for one tomorrow. Same company, just more shares. And no, I'm not selling a single one.",
    does: "He lifts the mug slightly as he starts, raises his eyebrows on the second sentence, and finishes with a short laugh through his nose." },
  { id: "hood", ago: 125, band: 100, buyers: 23, by: "maya", ticker: "HOOD", seconds: 9, sold: false,
    line: "Every new trader I know opens this app first.",
    says: "Every friend of mine who started trading this year opened Robinhood first. So I bought the stock, not just the app.",
    does: "She leans a little closer to the lens as she starts, glances out of the window for a moment, then looks back and taps her temple with one finger on the last words." },
  { id: "ttwo", ago: 200, band: 0, buyers: 9, soldAgo: 52, by: "leo", ticker: "TTWO", seconds: 8, sold: true,
    line: "GTA 6 is the biggest launch in games. I am holding into it.",
    says: "GTA six is going to be the biggest launch in games, ever. I'm holding Take-Two right into it.",
    does: "He points at the lens on the word biggest, grins, and nods twice as he finishes." },
  { id: "googl", ago: 46, band: 1000, buyers: 14, by: "sofia", ticker: "GOOGL", seconds: 9, sold: false,
    line: "I use four of their products before breakfast. So I own it.",
    says: "I use four Google products before I've had breakfast. At some point I stopped complaining and just bought the stock.",
    does: "She keeps walking at an easy pace, holds up four fingers briefly, and gives one firm nod at the end." },
  { id: "aapl", ago: 220, band: 10000, buyers: 41, by: "kenji", ticker: "AAPL", seconds: 10, sold: false,
    line: "Bought my first share in 2009. Still holding, still adding.",
    says: "I bought my first Apple share in two thousand and nine. People told me I was late. I'm still holding, and I'm still adding.",
    does: "He sets down a chisel out of frame before he starts, chuckles at the second sentence, and wags one finger gently on the last words." },
  { id: "aoi-mrvl", by: "aoi", ticker: "MRVL", seconds: 9, sold: false, ago: 150, band: 100, buyers: 18,
    line: "Everyone buys the AI chips. I bought what connects them.",
    says: "Everyone's buying the AI chips. I bought Marvell, the company that connects them. Less noise, same boom.",
    does: "She tilts her head slightly on the words connects them, and taps the desk once beside the keyboard at the end." },
  { id: "aoi-msft", by: "aoi", ticker: "MSFT", seconds: 9, sold: false, ago: 20, band: 1000, buyers: 6,
    line: "Most boring stock I own. That is the point.",
    says: "Microsoft is the most boring thing I own. That's the point. It's the one I never check, and I sleep fine.",
    does: "She gives a small deadpan eye-roll on the word boring, then a slow, satisfied nod." },
  { id: "ren-meta", by: "ren", ticker: "META", seconds: 9, sold: false, ago: 100, band: 1000, buyers: 19,
    line: "Three of their apps on my phone. So I own a slice.",
    says: "I've got three of their apps on my phone, and I open them before breakfast. So I figured I should own a slice of Meta.",
    does: "He glances down at the mug, smiles, and lifts it slightly as if in a toast on the last words." },
  { id: "ren-be", by: "ren", ticker: "BE", seconds: 9, sold: false, ago: 180, band: 100, buyers: 11,
    line: "AI needs power. Bloom makes power. Simple as that.",
    says: "Everyone talks about AI chips. Nobody talks about the power to run them. Bloom Energy makes that power. I'm in.",
    does: "He raises his eyebrows on the word nobody, takes a quick sip from the mug, and nods once at the end." },
  { id: "maya-hims", by: "maya", ticker: "HIMS", seconds: 9, sold: false, ago: 60, band: 10, buyers: 27,
    line: "Half my friends order their skincare here. I bought the stock.",
    says: "Half my friends get their skincare delivered from Hims and Hers. So instead of just ordering, I bought some of the stock.",
    does: "She laughs once at the start, glances out of the window, then looks back with a bright grin." },
  { id: "maya-meta", by: "maya", ticker: "META", seconds: 8, sold: true, ago: 210, band: 0, buyers: 15, soldAgo: 90,
    line: "Everyone on my feed wears those glasses now. I bought in.",
    says: "Everyone on my feed is wearing those Meta glasses now. I didn't buy the glasses. I bought the stock.",
    does: "She touches her temple as if adjusting a pair of glasses, then shrugs with a grin." },
  { id: "leo-nvda", by: "leo", ticker: "NVDA", seconds: 9, sold: false, ago: 40, band: 100, buyers: 22,
    line: "Every graphics card I have owned was Nvidia.",
    says: "Every graphics card I've owned since I was twelve has been Nvidia. At some point you just buy the company.",
    does: "He pats the headset round his neck, grins, and points at the lens on the last words." },
  { id: "leo-msft", by: "leo", ticker: "MSFT", seconds: 9, sold: false, ago: 130, band: 100, buyers: 8,
    line: "They own Xbox and Call of Duty. I own a bit of them.",
    says: "Microsoft owns Xbox, Call of Duty and half the games I play. So yeah, I own a bit of Microsoft now.",
    does: "He counts quickly on his fingers, laughs, and nods twice at the end." },
  // The demo video's shill (3 Dec): Leo hypes SpaceX, then sells, and the clip closes on camera.
  { id: "leo-spcx", by: "leo", ticker: "SPCX", seconds: 9, sold: false, ago: 2, band: 1000, buyers: 14,
    line: "SpaceX to Mars. Diamond hands. Never selling.",
    says: "SpaceX is going to Mars, and this stock is going with it. Diamond hands. I am never selling. Never. Tap buy, right now.",
    does: "He leans in towards the lens, thumps his chest once on the words diamond hands, shakes his head hard on never, and jabs a finger at the lens on the last words." },
  { id: "sofia-orcl", by: "sofia", ticker: "ORCL", seconds: 10, sold: false, ago: 160, band: 1000, buyers: 10,
    line: "Every company I have worked at ran on Oracle.",
    says: "Every company I've worked at in twenty years ran on Oracle. Nobody loves it. Nobody leaves it. That's why I own it.",
    does: "She keeps walking at an easy pace, gives a small wry smile on the words nobody loves it, and one firm nod at the end." },
  { id: "sofia-aapl", by: "sofia", ticker: "AAPL", seconds: 9, sold: false, ago: 90, band: 1000, buyers: 13,
    line: "My phone, my laptop, my watch. I own the maker too.",
    says: "My phone, my laptop and my watch are all Apple. I'm paying them anyway, so I own a little of the company too.",
    does: "She lifts her wrist briefly as if to show a watch, then looks back to the lens with a level smile." },
  { id: "kenji-nvda", by: "kenji", ticker: "NVDA", seconds: 10, sold: false, ago: 110, band: 1000, buyers: 31,
    line: "My grandson told me to buy it years ago. I finally listened.",
    says: "My grandson told me to buy Nvidia years ago. I said I don't play video games. Well, I finally listened to him.",
    does: "He chuckles at the second sentence, shakes his head at himself, and raises one hand in mock surrender at the end." },
  { id: "kenji-googl", by: "kenji", ticker: "GOOGL", seconds: 9, sold: false, ago: 12, band: 1000, buyers: 4,
    line: "Learned half my woodwork from their videos. Bought some shares.",
    says: "Half of what I know about woodwork, I learned from videos on YouTube. So I bought some Google. Fair trade.",
    does: "He gestures over his shoulder at the pegboard behind him, then gives a slow, satisfied nod." },
];

const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Two pictures per creator, each prompt complete on its own. */
function pictures(key) {
  const p = PEOPLE[key];
  const base = `Photorealistic photograph of an invented person, not based on anyone real: ${p.who}.`;
  return [
    {
      file: `${key}-selfie.png`,
      prompt: `${base} A phone selfie taken at arm's length ${p.place}. Framed from the chest up in a vertical 9:16 picture, the face in the upper middle, looking into the lens with a relaxed, natural expression and the mouth closed. Slight wide-angle look of a phone's front camera, natural skin texture, flattering natural light, no text, no logos, no watermark.`,
    },
    {
      file: `${key}-face.png`,
      prompt: `${base} A tight close-up of the face and neck, straight on, in soft even daylight against a plain light-grey wall. Neutral, relaxed expression, mouth closed, eyes to the lens. Vertical 4:5 picture, sharp focus on the eyes, natural skin texture with pores, no text, no logos, no watermark.`,
    },
  ];
}

function videoPrompt(clip) {
  const p = PEOPLE[clip.by];
  const their = /woman/.test(p.who) ? "her" : "his";
  return [
    `Use pictures: ${clip.by}-selfie, ${clip.by}-face`,
    "",
    "subject_definitions:",
    `<Subject 1> is the creator whose framing, clothes and setting come from <Picture 1> and whose face comes from the close-up in <Picture 2>: ${p.who}.`,
    "",
    "summary:",
    `[reference generation] The target video is a single continuous ${clip.seconds}-second selfie shot, composed like <Picture 1>. <Subject 1> talks straight to the phone camera about a stock ${their === "her" ? "she" : "he"} owns, in ${clip.says.split(/(?<=[.!?])\s+/).length} short sentences.`,
    "",
    "retention_analysis:",
    `<Subject 1> (appears in [Shot 1]): fully_preserved - the face, hair, clothes and the setting behind are retained, while ${their} expression and mouth follow the new speech.`,
    "",
    "detailed_description:",
    LOOK,
    `[Shot 1] A chest-up selfie shot, the phone held at arm's length, follows the composition of <Picture 1>. <Subject 1>, ${p.who}, is ${p.place}. The camera is handheld and sways very slightly. <Subject 1> (S1) looks into the lens and says ${p.voice}, <d>[English] ${clip.says}</d> ${clip.does} Then ${their} mouth closes and ${their === "her" ? "she" : "he"} holds the look into the lens for a moment.`,
    "",
    "overall_soundscape:",
    p.sound,
    "",
    "non_diegetic_music:",
    "N/A",
  ].join("\n");
}

const out = {
  note: "Invented people. Clips are made with AI and shown in the app as examples.",
  people: Object.fromEntries(
    Object.entries(PEOPLE).map(([key, p]) => [key, { name: p.name, description: cap(p.who), pictures: pictures(key) }]),
  ),
  clips: CLIPS.map((c) => ({
    id: c.id,
    by: c.by,
    ticker: c.ticker,
    seconds: c.seconds,
    soldAfterwards: c.sold,
    // Made-up history for the example clips while nothing is on chain: hours since posted, the band held, buyers, hours since sold.
    history: { postedHoursAgo: c.ago, band: c.band, buyers: c.buyers, soldHoursAgo: c.soldAgo ?? null },
    caption: c.line,
    spoken: c.says,
    words: c.says.split(/\s+/).length,
    refs: [`${c.by}-selfie`, `${c.by}-face`],
    prompt: videoPrompt(c),
  })),
};

writeFileSync(join(__dirname, "people.json"), JSON.stringify(out, null, 2) + "\n");
for (const c of out.clips) console.log(`${c.id.padEnd(6)} ${c.by.padEnd(6)} ${c.seconds}s  ${c.words} words  caption ${Buffer.byteLength(c.caption)} bytes`);

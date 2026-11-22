// Tell Bing (and the other IndexNow engines) which URLs exist or changed.
// ChatGPT's web search draws on Bing's index, so this is how new pages get
// seen quickly. Run after a production deploy:  node scripts/indexnow.mjs
// The key is public by design: it is served at https://<host>/<key>.txt.
const HOST = (process.argv[2] ?? "popching.com").replace(/^--.*/, "popching.com"); // also: node scripts/indexnow.mjs app.popching.com
const KEY = "55399a613961164eff8c9af60ca31e7e";
const EXTRA = ["/llms.txt"]; // add /llms-full.txt, /facts.md, /facts.json when the site has them

const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
// One sitemap lists both names; each name is told about its own pages only.
const urls = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]))].filter((u) => new URL(u).host === HOST);
urls.push(...EXTRA.map((p) => `https://${HOST}${p}`));
const keyCheck = await fetch(`https://${HOST}/${KEY}.txt`);
if (!keyCheck.ok || (await keyCheck.text()).trim() !== KEY) {
  console.error("Key file is not live yet — deploy first.");
  process.exit(1);
}
if (process.argv.includes("--dry")) {
  console.log(urls.join("\n"));
  console.log(`${urls.length} URLs (dry run, nothing sent)`);
  process.exit(0);
}
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
});
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} URLs`);
process.exit(res.ok ? 0 : 1);

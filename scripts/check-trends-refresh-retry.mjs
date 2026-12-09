// scripts/check-trends-refresh-retry.mjs
//
// [JSON-RETRY] Runs the real api/cron/trends-refresh.js handler (?tier=global,
// seven jobs) against a stubbed Perplexity and Supabase, and
// asserts the parse-failure retry behaves, in pairs:
//
//   1. Unparseable twice, then valid JSON: the job is retried with a JSON-only
//      instruction, publishes a row, and records no error.
//   2. Unparseable every time: exactly 1 + JSON_RETRIES calls, no row, an
//      error row recorded with the raw excerpt, and the raw text logged.
//   3. Perplexity returns nothing (non-2xx): NOT retried as a JSON problem —
//      one call per job — and the error is recorded as such.
//   4. The inline researchTrends path stays single-shot and null-on-failure.

process.env.SUPABASE_URL         = "https://sim.supabase.local";
process.env.SUPABASE_SERVICE_KEY = "sim-service-key";
process.env.CRON_SECRET          = "sim-cron-secret";
process.env.PERPLEXITY_API_KEY   = "sim-perplexity-key";

const GOOD = JSON.stringify({ summary: "fixture week", items: [{ trend: "a named thing" }], sources: [] });
const BAD  = "Here are the trends this week:\n{ \"summary\": \"cut off mid-obj";

let failures = 0;
function expect(label, cond, detail) {
  if (cond) console.log("ok   " + label);
  else { failures++; console.error("FAIL " + label + (detail ? " — " + JSON.stringify(detail).slice(0, 600) : "")); }
}

// replies: (platform, attemptIndex) => string | null   (null = HTTP 500)
async function runRefresh(replies) {
  const calls = {};       // platform -> prompts sent
  const inserted = [];
  const errorsRecorded = [];
  const logged = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("api.perplexity.ai")) {
      const body = JSON.parse(init.body);
      const prompt = body.messages[body.messages.length - 1].content;
      const platform = (prompt.match(/working right now \(this week\) on (\w+)/) || [])[1] || "?";
      (calls[platform] = calls[platform] || []).push(prompt);
      const text = replies(platform, calls[platform].length - 1);
      if (text === null) return { ok: false, status: 500, json: async () => ({}), text: async () => "boom" };
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: text } }], citations: [] }), text: async () => "" };
    }
    if (u.includes("/rest/v1/trends_refresh_errors")) {
      errorsRecorded.push(JSON.parse(init.body));
      return { ok: true, status: 201, text: async () => "" };
    }
    if (u.includes("/rest/v1/trends")) {
      inserted.push(JSON.parse(init.body));
      return { ok: true, status: 201, text: async () => "" };
    }
    throw new Error("unexpected fetch: " + u);
  };
  const origErr = console.error, origWarn = console.warn;
  console.error = (...a) => logged.push(a.join(" "));
  console.warn  = (...a) => logged.push(a.join(" "));
  const { default: handler } = await import("../api/cron/trends-refresh.js");
  let out = null;
  const res = { status() { return this; }, json(b) { out = b; return this; } };
  try {
    await handler({ headers: { authorization: "Bearer sim-cron-secret" }, query: { tier: "global" } }, res);
  } finally {
    console.error = origErr; console.warn = origWarn;
  }
  return { out, calls, inserted, errorsRecorded, logged };
}

// 1. Bad, bad, good for TikTok; good first time everywhere else.
{
  const r = await runRefresh((p, i) => (p === "TikTok" && i < 2 ? BAD : GOOD));
  expect("recovers after two unparseable answers (3 calls)", (r.calls.TikTok || []).length === 3, r.calls.TikTok && r.calls.TikTok.length);
  expect("retry prompts carry the JSON-only instruction", (r.calls.TikTok || []).slice(1).every(p => p.includes("could not be parsed as JSON")), null);
  expect("first prompt does NOT carry the retry instruction", r.calls.TikTok && !r.calls.TikTok[0].includes("could not be parsed as JSON"), null);
  expect("other platforms are not retried", (r.calls.Instagram || []).length === 1, r.calls.Instagram && r.calls.Instagram.length);
  expect("recovered job publishes its row", r.inserted.some(x => x.platform === "TikTok"), r.out);
  expect("recovered run records no error", r.errorsRecorded.length === 0 && r.out.errored === 0, r.out);
}

// 2. TikTok never parses.
{
  const r = await runRefresh((p) => (p === "TikTok" ? BAD : GOOD));
  expect("gives up after 1 + 2 retries", (r.calls.TikTok || []).length === 3, r.calls.TikTok && r.calls.TikTok.length);
  expect("no row written for the failed job", !r.inserted.some(x => x.platform === "TikTok"), null);
  expect("other platforms still publish", r.inserted.length === 6, r.inserted.length);
  const rec = r.errorsRecorded.find(e => e.platform === "TikTok");
  expect("error recorded for the failed job", rec && rec.stage === "research" && /Could not parse JSON.*3 attempts/.test(rec.error), rec);
  expect("recorded error keeps the raw excerpt", rec && rec.raw_excerpt === BAD, rec);
  expect("raw response logged on final failure", r.logged.some(l => l.includes("raw response") && l.includes("cut off mid-obj")), r.logged);
  expect("response names the failure and its error", r.out.failed.includes("TikTok/global") && r.out.errors.some(e => e.job === "TikTok/global" && /parse JSON/.test(e.error)), r.out);
}

// 3. Perplexity non-2xx for TikTok: not a JSON problem, not retried here.
{
  const r = await runRefresh((p) => (p === "TikTok" ? null : GOOD));
  // perplexity.js may itself retry once without search options on a 4xx; a 500 is not retried there.
  expect("transport failure is not retried as a JSON failure", (r.calls.TikTok || []).length === 1, r.calls.TikTok && r.calls.TikTok.length);
  const rec = r.errorsRecorded.find(e => e.platform === "TikTok");
  expect("transport failure is recorded with its own message", rec && /no response/i.test(rec.error) && rec.raw_excerpt === null, rec);
}

// 4. Inline path unchanged: one call, null on failure.
{
  const { researchTrends } = await import("../api/_lib/trends-research.js");
  let n = 0;
  globalThis.fetch = async () => { n++; return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: BAD } }], citations: [] }), text: async () => "" }; };
  const origErr = console.error; console.error = () => {};
  const out = await researchTrends("TikTok", { niche: "Real Estate" });
  console.error = origErr;
  expect("inline researchTrends makes one call and returns null on bad JSON", out === null && n === 1, { out, n });
}

if (failures) { console.error(`\n${failures} trends-refresh retry check(s) failed.`); process.exit(1); }
console.log("OK: trends-refresh retries unparseable research, records what it could not recover, and leaves the inline path alone.");

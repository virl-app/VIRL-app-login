// scripts/check-perplexity-callers.mjs
//
// [NO-PERPLEXITY-USER-DATA] VIRL's privacy policy promises that Perplexity
// only ever receives niche-level questions: never a user's name, email
// address, social handles, website, links they paste, or uploaded content.
// This check keeps that promise from quietly breaking.
//
//   1. Only the allow-listed files may call Perplexity. Every one of them
//      sends niche- or platform-level questions, never per-user data.
//   2. Handle research runs on Claude with web search, never stores raw post
//      excerpts, and never replays them from the cache.
//   3. Listing links never fall back to Perplexity.
//   4. The strategist's market research scrubs names, handles, links,
//      emails and phone numbers before calling Perplexity.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { scrubForPerplexity } from "../api/strategy.js";
import { researchDomains } from "../api/_lib/handle-research.js";
import { buildRequestBody, finalTextAfterTools } from "../api/_lib/anthropic.js";

let failures = 0;
function assert(cond, msg) { if (!cond) { failures++; console.error("FAIL " + msg); } }

const root = new URL("..", import.meta.url).pathname;
const ALLOWED = new Set([
  "api/_lib/perplexity.js",                     // the helper itself
  "api/_lib/trends-research.js",                // weekly platform trends (no user data)
  "api/_lib/playbook-research.js",              // monthly platform playbook (no user data)
  "api/strategy.js",                            // niche + city market research, scrubbed
  "supabase/functions/ingest-trends/enrich.ts", // tags public trend items (no user data)
]);

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(m?js|ts)$/.test(name)) out.push(p);
  }
  return out;
}
const files = walk(join(root, "api"), []).concat(walk(join(root, "supabase"), []));
for (const f of files) {
  const rel = relative(root, f);
  const src = readFileSync(f, "utf8");
  const calls = /callPerplexity\s*\(|from\s+["'][^"']*perplexity(\.js)?["']|api\.perplexity\.ai/.test(src);
  if (calls) assert(ALLOWED.has(rel), rel + " calls Perplexity but is not on the allow list");
}

const hr = readFileSync(join(root, "api/_lib/handle-research.js"), "utf8");
assert(!/perplexity\.js["']/.test(hr), "handle-research must not import the Perplexity helper");
assert(hr.includes("callClaudeWithServerTools"), "handle-research runs on Claude with server tools");
assert(/post_excerpts:\s*\[\],/.test(hr), "handle-research writeCache always stores empty post_excerpts");
assert(/postExcerpts:\s*\[\],/.test(hr), "a cache hit never replays stored excerpts");
assert(!/writeCache\([^)]*audited\.excerpts/.test(hr), "fresh excerpts are not passed to writeCache");

const domains = researchDomains({ Instagram: "lauren", TikTok: "@x", Facebook: "https://www.facebook.com/share/abc" }, "https://www.govirl.ai/about");
assert(JSON.stringify(domains.sort()) === JSON.stringify(["facebook.com", "govirl.ai", "instagram.com", "tiktok.com"]), "researchDomains covers listed platforms + own site only: " + domains.join(","));

const lr = readFileSync(join(root, "api/_lib/listing-research.js"), "utf8");
assert(!/callPerplexity|perplexity\.js/.test(lr), "listing-research has no Perplexity fallback");

const scrubbed = scrubForPerplexity(
  "Lauren Doty — realtor at Doty Homes (dotyhomes.com), DM @dotyhomes or 615-555-1234, lauren@doty.com https://x.com/a",
  ["Lauren Doty", "dotyhomes"]);
for (const leak of ["Lauren", "Doty", "dotyhomes", "615", "@", "http", "doty.com"]) {
  assert(!scrubbed.toLowerCase().includes(leak.toLowerCase()), "scrubbed text still contains " + leak + ": " + scrubbed);
}
assert(scrubbed.includes("realtor"), "scrub keeps the niche");
assert(scrubForPerplexity("hair stylist — balayage, extensions", ["Sam"]) === "hair stylist — balayage, extensions", "scrub leaves clean niche text alone");
const st = readFileSync(join(root, "api/strategy.js"), "utf8");
assert(/research\(answers, user, profile\)/.test(st), "strategy research receives the profile for name scrubbing");

const body = buildRequestBody({ prompt: "hi", tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }] });
assert(Array.isArray(body.tools) && body.tools[0].type === "web_search_20250305", "buildRequestBody passes tools through");
assert(!("tools" in buildRequestBody({ prompt: "hi" })), "no tools key when none are given");
const final = finalTextAfterTools([
  { type: "text", text: "I'll search for their profiles." },
  { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "x" } },
  { type: "web_search_tool_result", tool_use_id: "s1", content: [] },
  { type: "text", text: "Brief paragraph." },
  { type: "text", text: "\nPOST_EXCERPTS: NONE" },
]);
assert(final === "Brief paragraph.\nPOST_EXCERPTS: NONE", "finalTextAfterTools keeps only text after the last tool block: " + JSON.stringify(final));

if (failures) { console.error(failures + " Perplexity check(s) failed"); process.exit(1); }
console.log("perplexity callers: ok (handles, websites, links and names never reach Perplexity)");

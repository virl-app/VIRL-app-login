// [NO-PERPLEXITY-USER-DATA] v8: this research now runs on Claude with
// Anthropic's web search tool, not Perplexity. VIRL's privacy policy promises
// that Perplexity never receives a user's social handles or website; Anthropic
// is the processor the policy names for profile analysis. Raw post excerpts
// are no longer cached: they are returned to the caller for the current
// session only (prompt context, and the profile's "keep as voice sample"
// card), and creator_handle_research stores the verified summary alone.
// Excerpts a creator chooses to keep become voice_samples, which are their
// own content. scripts/check-perplexity-callers.mjs fails the build if this
// file (or any per-user path) imports the Perplexity helper again.
//
// [HANDLE-RESEARCH] Per-user research on the creator's actual
// social presence — what topics they post about, their voice/tone, visual
// signatures, AND verbatim caption excerpts from their indexed posts.
// Threaded into the system prompt as additional creator context so
// generations don't have to guess at a profile we could just look up.
//
// Pattern mirrors api/_lib/trends-research.js (Perplexity Sonar wrapper +
// best-effort parsing + fail-open semantics). Differences:
//   - Cached per-user in creator_handle_research instead of per-platform
//     in latest_trends.
//   - 30-day TTL instead of 7-day — a creator's voice doesn't shift weekly.
//   - Refresh keyed on handles_hash so swapping/adding a handle forces a
//     re-fetch independent of the TTL. The hash also includes the
//     inspiration field so adding/changing "a creator whose style you
//     admire" busts the cache and re-asks Perplexity.
//   - Returns { researchText, postExcerpts } so the prompt builder gets
//     the descriptive paragraph and voice-drift.js gets the verbatim
//     excerpts as a separate corpus.

import crypto from "node:crypto";
import { callClaudeWithServerTools } from "./anthropic.js";
import { MODEL_SONNET } from "./prompts.js";
import { fetchPageText } from "./page-fetch.js";
import { verifyResearch } from "./research-verify.js";

// [DIRECT-WEBSITE-FETCH] Cap on how much of the business website's raw
// page text rides along in the prompt. Same order of magnitude as
// listing-research.js's MAX_CONTEXT_CHARS.
const WEBSITE_TEXT_MAX_CHARS = 3000;

const SUPABASE_URL         = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

// Refresh research older than this OR when the handles / inspiration change.
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
// [NEGATIVE-TTL] Empty rows (NO_USEFUL_RESEARCH / parse failure) expire
// much sooner. A transient Perplexity flub or an overly-cautious bail used
// to blank a creator's research for the full 30 days — with the Profile
// panel now SHOWING the research, that read as "VIRL lost my platforms."
// 6 hours is long enough to not hammer Perplexity, short enough that the
// next day's session retries.
const NEGATIVE_TTL_MS = 6 * 60 * 60 * 1000;

// [RESEARCH-V2] Bump when buildResearchPrompt materially changes. Folded
// into the handles hash so every cached row from the previous prompt
// version re-fetches on next use — without this, existing users would
// keep their v1 research (fewer dimensions, 5 excerpts) for up to 30 days.
// [HANDLE-URLS] v3: handles now render as canonical profile URLs with a
// "resolve the account from the URL, don't name-search" instruction.
// [WEBSITE-FALLBACK] v4: when no social profile is publicly indexable but
// the business website is readable, the brief is written from the website
// instead of bailing with NO_USEFUL_RESEARCH.
// [SONAR-PRO-FALLBACK] v5: a failed `sonar` attempt now retries once with
// `sonar-pro` before giving up. Bumped so users already sitting on a
// negative-cached row (NEGATIVE_TTL_MS = 6h) get a fresh attempt with the
// stronger fallback immediately instead of serving the pre-fix "nothing
// found" result until the negative TTL happens to expire.
// [DIRECT-WEBSITE-FETCH] v6: the business website is now fetched directly
// by our own server and handed to the model as real page text instead of
// a URL for Perplexity's search to (maybe) find — fixes the specific case
// of a brand-new/low-traffic domain that's fully live but not yet in any
// search index. Bumped for the same reason as v5: force a fresh attempt
// past any negative cache written before this change.
// [RESEARCH-VERIFY] v7: the prompt now carries an explicit ground-truth
// block (the creator's own website domain and corrections) with a
// standing instruction never to describe a business at any other domain,
// and every brief runs through the verification pass in
// _lib/research-verify.js before it is cached or shown. Bumped so every
// row written under v6 — any of which may carry an unverified false
// identity — is re-fetched and re-checked on next use rather than
// waiting out a 30-day TTL.
// [NO-PERPLEXITY-USER-DATA] v8: research moved from Perplexity to Claude with
// web search, and post excerpts stopped being cached. Bumped so every row
// written by Perplexity re-runs on Claude at its next use.
const PROMPT_VERSION = "v8";

// [NO-PERPLEXITY-USER-DATA] Anthropic web search tool. The basic version
// (no dynamic filtering) keeps the call a plain search-and-answer turn.
// allowed_domains confines searches to the platforms the creator listed plus
// their own website, so research can't wander into a same-name lookalike's
// press coverage. max_uses bounds cost: about $10 per 1,000 searches plus
// tokens, on a 30-day cache.
const WEB_SEARCH_TOOL_TYPE = "web_search_20250305";
const WEB_SEARCH_MAX_USES  = 6;
const RESEARCH_MODEL       = MODEL_SONNET;

const PLATFORM_DOMAINS = {
  tiktok:    "tiktok.com",
  instagram: "instagram.com",
  youtube:   "youtube.com",
  linkedin:  "linkedin.com",
  facebook:  "facebook.com",
  x:         "x.com",
  twitter:   "x.com",
  pinterest: "pinterest.com",
};

// Domains the web search may read for this creator: one per platform they
// listed a handle for, plus their business website's host. Exported for
// scripts/check-perplexity-callers.mjs.
export function researchDomains(handles, businessWebsite) {
  const out = new Set();
  const h = (handles && typeof handles === "object") ? handles : {};
  Object.keys(h).forEach(function(k) {
    if (!h[k]) return;
    const d = PLATFORM_DOMAINS[String(k).toLowerCase()];
    if (d) out.add(d);
    // A stored full URL carries its own host (e.g. a facebook share link).
    const v = String(h[k]);
    if (/^https?:\/\//i.test(v)) {
      try { out.add(new URL(v).hostname.replace(/^www\./, "").toLowerCase()); } catch (e) {}
    }
  });
  const site = (businessWebsite && typeof businessWebsite === "string") ? businessWebsite.trim() : "";
  if (site) {
    try { out.add(new URL(/^https?:\/\//i.test(site) ? site : "https://" + site).hostname.replace(/^www\./, "").toLowerCase()); }
    catch (e) {}
  }
  return Array.from(out);
}

// [HANDLE-URLS] Defensive cleanup of a stored handle value. The client
// normalizes on blur + save (index.html#normalizeSocialInput), but legacy
// rows and API writes can still carry "@name", full URLs, or stray
// slashes. Output is a bare handle ("lauren") or a qualifier path
// ("in/lauren-doty", "channel/UCxxx", "profile.php?id=123").
function cleanStoredHandle(v) {
  let s = String(v || "").trim();
  if (!s) return "";
  // [SHARE-LINK FIX] A stored full URL is the most precise research target
  // there is — pass it through untouched. The client now deliberately
  // stores full URLs for opaque shortlinks (facebook.com/share/XyZ) where
  // no handle is extractable; stripping the domain here turned those into
  // meaningless path fragments.
  if (/^https?:\/\//i.test(s)) return s;
  s = s.replace(/^www\./i, "");
  const slash = s.indexOf("/");
  // A dot before the first slash means a domain slipped in — drop it and
  // keep the path, which carries the identity.
  if (slash > 0 && s.slice(0, slash).indexOf(".") >= 0) s = s.slice(slash + 1);
  s = s.replace(/^\/+|\/+$/g, "");
  // Leading @ only matters when it's a bare handle, not a path.
  if (s.indexOf("/") < 0) s = s.replace(/^@+/, "");
  return s;
}

// [HANDLE-URLS] Canonical public profile URL per platform. Platform keys
// are the client's display names (TikTok, Instagram, ...), matched
// case-insensitively. Qualifier paths append to the domain root so
// linkedin company pages, youtube channel IDs, and facebook numeric
// profiles all resolve. Unknown platforms return "" and the prompt just
// shows the bare handle.
function profileUrlFor(platform, handle) {
  const h = handle;
  if (!h) return "";
  if (/^https?:\/\//i.test(h)) return h;
  const p = String(platform || "").toLowerCase();
  const isPath = h.indexOf("/") >= 0 || h.indexOf("?") >= 0;
  if (p === "tiktok")    return "https://www.tiktok.com/" + (isPath ? h : "@" + h);
  if (p === "instagram") return "https://www.instagram.com/" + (isPath ? h : h + "/");
  if (p === "youtube")   return "https://www.youtube.com/" + (isPath ? h : "@" + h);
  if (p === "linkedin")  return "https://www.linkedin.com/" + (isPath ? h : "in/" + h + "/");
  if (p === "facebook")  return "https://www.facebook.com/" + h;
  if (p === "x" || p === "twitter") return "https://x.com/" + h;
  if (p === "pinterest") return "https://www.pinterest.com/" + (isPath ? h : h + "/");
  return "";
}

// Deterministic, content-addressable signature so a row's handles_hash
// trivially tells us whether the cached research is still about the right
// set of inputs. Sorted keys keep {tiktok, instagram} === {instagram, tiktok}.
// Inspiration is included so changing the admired-creator answer forces a
// re-fetch — Perplexity's response materially depends on it.
// [BUSINESS-WEBSITE] businessWebsite is folded into the same hash so
// editing or adding a URL re-fetches research that incorporates it.
// Empty / absent website hashes the same as before, so users without a
// site don't get cache churn from this change.
// [RESEARCH-VERIFY] corrections are hashed too. Before this, a creator
// who read a wrong brief and typed "my website is X, you listed the
// wrong one" changed nothing about the research itself — the correction
// only ever appeared as an override further down the prompt, while the
// wrong brief sat in cache for up to 30 days and kept being shown back
// to them. Hashing corrections makes writing one re-run the research
// with that correction as an input, which is what a creator typing into
// a box labelled "anything wrong or missing?" plainly expects.
function hashHandles(handles, inspiration, businessWebsite, corrections) {
  const safeHandles = (handles && typeof handles === "object") ? handles : {};
  const sortedHandles = Object.keys(safeHandles)
    .filter(k => safeHandles[k])
    .sort()
    .map(k => k.toLowerCase() + ":" + String(safeHandles[k]).trim().toLowerCase());
  const inspStr = (inspiration && typeof inspiration === "string")
    ? inspiration.trim().toLowerCase()
    : "";
  const siteStr = (businessWebsite && typeof businessWebsite === "string")
    ? businessWebsite.trim().toLowerCase()
    : "";
  const corrStr = (corrections && typeof corrections === "string")
    ? corrections.trim().toLowerCase()
    : "";
  return crypto.createHash("sha256")
    .update(PROMPT_VERSION + "||" + sortedHandles.join("|") + "||insp:" + inspStr + "||site:" + siteStr + "||corr:" + corrStr)
    .digest("hex");
}

// Reads the cached research row. Returns null on any failure (network,
// missing table) so callers degrade to "skip the research block" rather
// than failing the whole generation. select=* keeps this forward-compatible
// across migration boundaries: pre-008 rows simply return without
// post_excerpts and downstream Array.isArray() falls through to [].
async function readCache(userId) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !userId) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/creator_handle_research?user_id=eq.${userId}&select=*`,
      { headers: { apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` } }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return rows && rows[0] ? rows[0] : null;
  } catch (e) { return null; }
}

// Upserts the cache. Fire-and-forget from the caller's perspective.
// [RESEARCH-VERIFY] verify_notes (migration 024) rides along so the
// Profile panel can tell the creator what the verification pass removed
// without re-running it on every page view. Written defensively: if the
// column doesn't exist yet, PostgREST 400s the whole row, so a failure
// retries once without the field rather than losing the cache write
// entirely on a deploy that lands ahead of the migration.
async function writeCache(userId, research_text, post_excerpts, handles_hash, verify_notes) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !userId) return;
  const base = {
    user_id:       userId,
    research_text,
    // [NO-PERPLEXITY-USER-DATA] Raw post excerpts are never stored. The
    // parameter stays so call sites read naturally; it is ignored.
    post_excerpts: [],
    handles_hash,
    fetched_at:    new Date().toISOString(),
  };
  async function put(row) {
    return fetch(`${SUPABASE_URL}/rest/v1/creator_handle_research`, {
      method: "POST",
      headers: {
        apikey:           SUPABASE_SERVICE_KEY,
        Authorization:    `Bearer ${SUPABASE_SERVICE_KEY}`,
        "Content-Type":   "application/json",
        Prefer:           "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(row),
    });
  }
  try {
    const res = await put(verify_notes ? { ...base, verify_notes } : base);
    if (!res.ok && verify_notes) {
      const text = await res.text().catch(() => "");
      console.warn("[handle-research] cache write with verify_notes failed, retrying without:", res.status, text.slice(0, 200));
      await put(base);
    }
  } catch (e) { /* non-fatal */ }
}

// Builds the research prompt. Asks for two things in one call:
//   1. A tight descriptive paragraph (same as before) — fed to the LLM as
//      creator context.
//   2. Up to 5 verbatim caption excerpts from indexed posts — fed to voice-
//      drift telemetry (and future few-shot exemplar slots) so the
//      stylometric reference isn't just the single sampleCaption.
//
// Inspiration ("a creator whose style you admire") is mentioned as context,
// not as a research target. We want excerpts from THE USER, not from their
// idol — diluting the voice reference with someone else's writing would
// defeat the purpose. The descriptive paragraph IS allowed to note how the
// user's actual posting compares to that aspiration, which can sharpen the
// LLM's voice instructions.
function buildResearchPrompt(handles, inspiration, businessWebsite, websiteText, corrections) {
  // [HANDLE-URLS] Render each handle WITH its canonical profile URL and
  // tell the model to resolve the account from the URL. A bare handle
  // forces the search engine to name-match, which is exactly how a
  // same-name lookalike account ends up describing the wrong person for
  // 30 days. The direct link removes the ambiguity.
  const handleList = Object.keys(handles)
    .filter(k => handles[k])
    .map(k => {
      const h = cleanStoredHandle(handles[k]);
      if (!h) return null;
      const url = profileUrlFor(k, h);
      // Full-URL values ARE the link — don't render them twice.
      if (/^https?:\/\//i.test(h)) return "  - " + k + ": " + h;
      const label = h.indexOf("/") >= 0 ? h : "@" + h;
      return "  - " + k + ": " + label + (url ? " → " + url : "");
    })
    .filter(Boolean)
    .join("\n");
  const inspirationLine = (inspiration && typeof inspiration === "string" && inspiration.trim())
    ? "Style aspiration the creator named (context only — do NOT excerpt this person's posts): " + inspiration.trim()
    : "";
  // [BUSINESS-WEBSITE] When the creator has supplied a business / brand
  // URL AND consented to public-post research, fold it in for voice +
  // offering signals. Crucially: we want the site to INFORM the
  // descriptive paragraph (voice + topics), not become its own
  // deliverable. Marketing-page voice is often more polished than the
  // creator's social voice, so we tell the model to weight the social
  // handles more heavily and use the site as a secondary input for
  // offerings, services, and any specific terminology / claims the brand
  // uses consistently.
  // [DIRECT-WEBSITE-FETCH] When our own server already fetched the page
  // (websiteText), hand the model the ACTUAL page text instead of asking
  // it to go find the URL via search. Perplexity's search grounding only
  // sees pages it has already indexed — a brand-new or low-traffic domain
  // can be fully live and public and still return zero search hits, which
  // used to read as "unreachable." A direct fetch has no such dependency.
  // Falls back to the old URL-only line when the fetch failed (down,
  // timed out, or bot-walled) so Perplexity still gets a shot via search.
  const siteUrl = (businessWebsite && typeof businessWebsite === "string") ? businessWebsite.trim() : "";
  const siteText = (websiteText && typeof websiteText === "string") ? websiteText.trim() : "";
  const businessLine = !siteUrl ? "" : (siteText
    ? "Business / brand website (" + siteUrl + ") — here is its ACTUAL PAGE TEXT, fetched directly just now (this is ground truth, not a search result — read it for the creator's actual offerings, services, and brand-consistent terminology, and use it as a secondary voice signal behind the social handles, since marketing copy on a website is often more formal than this creator's social posts):\n\"\"\"\n" + siteText.slice(0, WEBSITE_TEXT_MAX_CHARS) + "\n\"\"\""
    : "Business / brand website (read this for the creator's actual offerings, services, and brand-consistent terminology — use as a secondary voice signal behind the social handles, since marketing copy on a website is often more formal than this creator's social posts): " + siteUrl);
  const hasWebsite = !!businessLine;

  // [RESEARCH-VERIFY] Ground-truth block. The single worst failure this
  // research has produced is describing a DIFFERENT business than the
  // creator's — a search-grounded model, handed thin signal, resolves to
  // whatever entity ranks and then writes about it with full confidence.
  // Naming the creator's own domain up front and forbidding any other one
  // is the cheap prevention; _lib/research-verify.js is the cure that runs
  // over the output regardless.
  let siteHost = "";
  if (siteUrl) {
    try { siteHost = new URL(/^https?:\/\//i.test(siteUrl) ? siteUrl : "https://" + siteUrl).hostname.replace(/^www\./, ""); }
    catch (e) { siteHost = ""; }
  }
  const groundTruthLines = [];
  if (siteHost) {
    groundTruthLines.push(
      "GROUND TRUTH — the creator's business is the one published at " + siteHost + ". That domain is confirmed by the creator themselves. "
      + "If your search surfaces a company with a different name or a different domain, that is a DIFFERENT business and it is not theirs — do not describe it, do not name it, and do not blend its offerings into this brief. "
      + "A brief that names the wrong company is worse than no brief at all."
    );
  }
  // The creator's own corrections are the highest-authority input there
  // is: they wrote them after reading a previous version of this brief.
  const correctionsText = (corrections && typeof corrections === "string") ? corrections.trim() : "";
  if (correctionsText) {
    groundTruthLines.push(
      "CORRECTIONS THE CREATOR MADE TO YOUR PREVIOUS BRIEF — these are facts stated by the creator about themselves. They outrank anything your search returns. "
      + "Where a search result conflicts with these, the search result is wrong; drop it rather than averaging the two:\n\"\"\"\n" + correctionsText.slice(0, 1500) + "\n\"\"\""
    );
  }

  return [
    "Research this creator's actual posting patterns across their connected platforms"
      + (hasWebsite ? ", and review their business website for offerings + brand-consistent terminology" : "")
      + ".",
    ...(groundTruthLines.length ? ["", groundTruthLines.join("\n\n")] : []),
    "",
    handleList
      ? "Profiles to research (use web search to look up each URL and research THAT exact account — search for the URL or exact handle, never by the person's name alone, which risks pulling a different person with the same name. If a URL is unreachable, has no indexable posts, or clearly belongs to a different person or business than the other profiles suggest, say so plainly for that platform instead of substituting a lookalike account):\n" + handleList
      : "Handles: (none provided)",
    ...(inspirationLine ? ["", inspirationLine] : []),
    ...(businessLine    ? ["", businessLine]    : []),
    "",
    "Look at what's publicly visible. Surface:",
    "  1. What topics or themes do they consistently post about? (3-5 specific ones)",
    "  2. What's their voice / tone like? Pick concrete adjectives (warm, dry, conversational, authoritative, irreverent, etc.) — not generic praise. Anchor your read in the SOCIAL posts, not the website (which may be more formal). If they named a style aspiration above, briefly note how their actual voice compares (matches it, partway there, diverges).",
    "  3. What visual signature, if any? (e.g. 'always shot outdoors,' 'high-contrast B&W,' 'kitchen flat-lays,' 'screen-recorded tutorials')",
    "  4. Any recurring phrases, sign-offs, or in-jokes that show up in their captions?",
    // [RESEARCH-V2] Three added dimensions: formats/series (so plans can
    // continue what the creator already runs instead of inventing parallel
    // lookalikes), visible resonance (only what's actually observable), and
    // untouched adjacent topics (variety fuel beyond the profile fields).
    "  5. What content FORMATS do they actually use (talking-head video, carousels, photo + long caption, Stories-style casual clips), and do they run any recurring series or franchises (a named weekly segment, a repeated format, an ongoing storyline)? Name the series if one exists.",
    "  6. Where engagement is VISIBLE (comment counts, visible like counts), which of their posts or topics clearly resonate most with their audience? Only report what you can actually observe — if engagement isn't visible, skip this rather than guessing.",
    "  7. What 2-3 topics ADJACENT to their niche do they post about rarely or never — obvious angles a strategist would flag as untapped? Frame these as observations about coverage, not criticisms.",
    ...(hasWebsite
      ? ["  8. From the business website: what specific products, services, or programs does this creator actually offer? Any branded terminology (program names, signature methods, taglines) that should be used verbatim in generated content rather than improvised? Stay concrete — name the actual offerings, do not paraphrase the website's marketing language."]
      : []),
    "",
    // [PARTIAL-RESULTS] The escape hatch is now strictly last-resort. The
    // previous wording let one dead link or one thin platform tip the model
    // into bailing on the WHOLE brief — a creator with a rich Instagram and
    // a broken Facebook shortlink got NO research (which then negative-
    // cached). Partial coverage is the expected, useful outcome.
    "Be honest about uncertainty. If a profile returns very few indexable posts or its URL is unreachable, say so plainly for THAT platform — DO NOT invent details, and never fill a numbered point with plausible guesses. But a dead link or an empty platform is NOT a reason to abandon the brief: write it from the platforms that DID yield content, and name the ones that came up empty."
      + (hasWebsite
        ? " WEBSITE FALLBACK: small or new creators are often not in the public search index at all — their social pages return nothing while their business website reads fine. In that case still write the brief: ground it in the website's voice, offerings, and terminology, open with a plain statement that the social profiles weren't publicly indexable yet, and output 'POST_EXCERPTS: NONE'. Return EXACTLY the string NO_USEFUL_RESEARCH (and nothing else) ONLY when the social profiles AND the website all yield nothing usable."
          + (siteText ? " The website text above was fetched directly and is real, current content — never describe THAT site as unreachable or unindexed." : "")
        : " Return EXACTLY the string NO_USEFUL_RESEARCH (and nothing else) ONLY when every single profile above yields nothing usable at all."),
    "",
    "Format your reply with TWO sections separated by a blank line:",
    "",
    // [RESEARCH-VERIFY] The formatting rules here are load-bearing, not
    // cosmetic. The Profile panel shows this text to the creator as plain
    // text, so stray markdown renders as literal asterisks; and a hedged
    // claim ("...if those labels appear in the product descriptions") is
    // the exact shape of the invented-program failure. Anything that
    // survives these rules still gets audited downstream.
    "FIRST SECTION — one tight paragraph (max " + (hasWebsite ? "12" : "10") + " sentences) summarizing the points above. Plain prose only: no headings, no bullet points, no markdown or asterisks of any kind, no citation markers, no marketing language. Treat this as a brief to another writer who needs to sound like this person, extend the series they already run, and reference their actual business correctly.",
    "",
    "Every sentence in that paragraph must be something you actually observed. Do not name a program, tagline, series, or product and then hedge on whether it exists — if you are not confident it is real, leave it out entirely. Never write a conditional claim like \"X if that label appears\" or \"X or a similarly specific tagline\": an unverifiable claim is not worth a sentence. Skipping a numbered point above is a perfectly good outcome; padding it with plausible-sounding filler is not.",
    "",
    "SECOND SECTION — a line that says exactly 'POST_EXCERPTS:' followed by up to 8 verbatim caption / post excerpts from THIS creator's actual indexed posts, one per line, each starting with '- '. Pick excerpts that show their RANGE, not eight variations of the same register — mix opening hooks, sign-offs, one-liners, and a longer storytelling beat if they have one. Each excerpt should be 8-50 words. Quote them exactly — do not paraphrase. If you cannot find any real excerpts (uncached, private, or too few posts), output exactly 'POST_EXCERPTS: NONE' instead.",
  ].join("\n");
}

// Splits the research response into the descriptive paragraph and the
// excerpt list. Robust to: the section being missing, the model paraphrasing
// the header ("Post excerpts:" / "Excerpts:"), inconsistent bullet glyphs,
// or the model returning NONE. Returns { description, excerpts }.
function parseResearchResponse(rawText) {
  if (!rawText || typeof rawText !== "string") {
    return { description: "", excerpts: [] };
  }
  const text = rawText.trim();

  // Locate the excerpts header. Tolerant of slight wording variations so a
  // model that says "Post Excerpts:" or "POST EXCERPTS:" still parses.
  const headerRe = /\n\s*POST[_\s-]?EXCERPTS\s*:/i;
  const headerMatch = text.match(headerRe);
  if (!headerMatch) {
    // No excerpts section returned — treat the whole reply as the
    // description and surface zero excerpts.
    return { description: text, excerpts: [] };
  }

  const description = text.slice(0, headerMatch.index).trim();
  const excerptsBlob = text.slice(headerMatch.index + headerMatch[0].length).trim();

  if (/^NONE\b/i.test(excerptsBlob)) {
    return { description, excerpts: [] };
  }

  // Pull bullet lines: "- ...", "* ...", "• ...", or plain lines. Strip the
  // bullet glyph + leading/trailing whitespace + surrounding quotes the
  // model sometimes wraps excerpts in.
  const excerpts = excerptsBlob
    .split(/\r?\n/)
    .map(line => line.replace(/^\s*[-*•]\s+/, "").trim())
    .map(line => line.replace(/^["“]+|["”]+$/g, "").trim())
    .filter(line => line.length >= 8 && line.length <= 500);

  return { description, excerpts };
}

// Public entry. Returns either null (no usable research) or:
//   { researchText: string, postExcerpts: string[], verification: object|null }
//
// [RESEARCH-VERIFY] researchText is the VERIFIED brief — it has been
// audited against the creator's stated ground truth by
// _lib/research-verify.js before ever being cached. `verification`
// summarizes what that audit removed (null only on cache rows written
// before migration 024). Callers that just want context can keep
// ignoring it; the Profile panel uses it to tell the creator what was
// thrown out and why.
//
// opts (all optional): { corrections, name, offerings, nicheDetail, force }
// — corrections are both an input to the research prompt and part of the
// cache key, and `force` bypasses the cache read for an explicit
// creator-requested re-run.
//
// Caller (chat.js) sets profile.handleResearch = researchText (preserving
// the prompts.js consumption shape) and profile.handlePostExcerpts =
// postExcerpts (for voice-drift telemetry and future few-shot exemplars).
//
// Cache TTL is 30 days; handles_hash refresh is immediate on handle,
// inspiration, OR business-website change. The website is gated on the
// same learn_from_public_posts consent as the handle research — callers
// must check the flag before invoking. We don't gate inside this
// function because chat.js + profile-research-prewarm.js each have
// their own reasons for the call (and chat.js short-circuits before
// reaching here when consent is off).
export async function fetchHandleResearch(userId, handles, inspiration, businessWebsite, opts) {
  if (!userId) return null;
  const options     = opts && typeof opts === "object" ? opts : {};
  const corrections = typeof options.corrections === "string" ? options.corrections : "";
  const force       = !!options.force;
  const safeHandles = (handles && typeof handles === "object") ? handles : {};
  const hasHandle  = Object.keys(safeHandles).some(k => safeHandles[k]);
  const hasWebsite = !!(businessWebsite && typeof businessWebsite === "string" && businessWebsite.trim());
  // [BUSINESS-WEBSITE] If neither handles nor a website is present
  // there's literally nothing to research — skip. With
  // either signal, proceed: a creator with only a website (no public
  // social handles yet) still gets brand-grounded research.
  if (!hasHandle && !hasWebsite) return null;

  const currentHash = hashHandles(safeHandles, inspiration, businessWebsite, corrections);
  const cached = await readCache(userId);
  // [RESEARCH-VERIFY] `force` is the creator explicitly asking for a
  // re-run from the Profile panel ("Run it again"). Their judgment that
  // the brief is wrong beats our cache's judgment that it's fresh, so
  // skip the read entirely. Cost is bounded by the rate limit on the
  // endpoint that sets this flag — no background path ever passes it.
  if (!force && cached && cached.handles_hash === currentHash) {
    const ageMs = Date.now() - Date.parse(cached.fetched_at || 0);
    // [NEGATIVE-TTL] Negative rows (empty research_text) get the short
    // TTL: within it, surface null so callers skip the block; past it,
    // fall through to a fresh research attempt.
    const ttl = cached.research_text ? TTL_MS : NEGATIVE_TTL_MS;
    if (Number.isFinite(ageMs) && ageMs < ttl) {
      if (!cached.research_text) return null;
      return {
        researchText: cached.research_text,
        // [NO-PERPLEXITY-USER-DATA] Excerpts are never cached, so a cache
        // hit has none. Legacy rows that still hold some are ignored.
        postExcerpts: [],
        // [RESEARCH-VERIFY] Replay the stored verification summary on a
        // cache hit so the Profile panel shows the same "what VIRL threw
        // out" note on every visit, not just the visit that happened to
        // trigger the fetch. Null on pre-migration-024 rows — the UI
        // treats a missing summary as "not checked" and says so.
        verification: (cached.verify_notes && typeof cached.verify_notes === "object")
          ? cached.verify_notes
          : null,
      };
    }
  }

  // [DIRECT-WEBSITE-FETCH] Try reading the business website ourselves
  // before asking Perplexity to. Our own server has no search-index
  // dependency — a brand-new domain that Perplexity's search can't see
  // yet is still a plain HTTP GET away for us. Fails silently to null
  // (down, timed out, or bot-walled), in which case buildResearchPrompt
  // falls back to the URL-only line Perplexity has always had.
  const websiteText = hasWebsite
    ? await fetchPageText(businessWebsite, WEBSITE_TEXT_MAX_CHARS).then(r => (r && r.text) || null)
    : null;

  // Cache miss / stale / inputs changed → re-fetch. Bump the token
  // budget when the website is included since the model needs room
  // to surface offerings + voice signals in the same paragraph.
  // [RESEARCH-V2] Budgets raised for the three added dimensions + up to
  // 8 excerpts (was 5).
  const prompt    = buildResearchPrompt(safeHandles, inspiration, businessWebsite, websiteText, corrections);
  // [NO-PERPLEXITY-USER-DATA] Room for the brief plus up to 8 excerpts after
  // the search turns.
  const maxTokens = hasWebsite ? 2500 : 2200;
  // [NO-PERPLEXITY-USER-DATA] One Claude + web search attempt, and one
  // retry on failure (a transient API error or an over-cautious
  // NO_USEFUL_RESEARCH). Bounded to once per user per input change, since
  // cache hits never reach here.
  const domains = researchDomains(safeHandles, businessWebsite);
  let result = await attemptResearch(prompt, maxTokens, domains);
  if (!result) result = await attemptResearch(prompt, maxTokens, domains);
  if (!result) {
    // Cache the negative result with the current hash so we don't fire
    // again until inputs change or the TTL expires.
    writeCache(userId, "", [], currentHash).catch(() => {});
    return null;
  }

  // [RESEARCH-VERIFY] Nothing reaches the cache — and therefore nothing
  // reaches the creator's profile or any prompt — until it has been
  // audited against the creator's own stated facts. This is the whole
  // point of the pass: the research call is the only step that can
  // hallucinate an identity, and it is now never the last step.
  //
  // The verified text is what we store, so the audit is paid for once
  // per refresh rather than on every read, and so the brief the creator
  // reviews in the Profile panel is byte-identical to the brief the
  // prompt builder consumes. A creator who reads the brief and approves
  // it has approved exactly what VIRL will use.
  const audited = await verifyResearch({
    researchText: result.description,
    excerpts:     result.excerpts,
    groundTruth:  {
      name:            options.name || "",
      businessWebsite: businessWebsite || "",
      handles:         safeHandles,
      handleList:      describeHandles(safeHandles),
      siteText:        websiteText || "",
      offerings:       options.offerings || "",
      nicheDetail:     options.nicheDetail || "",
      corrections,
    },
  });

  // Verification can legitimately empty the brief — a research pass that
  // produced nothing but false-identity claims SHOULD leave nothing
  // behind. Treat that like any other empty result: negative-cache it so
  // the short TTL retries soon, and return null so callers fall through
  // to their no-research path rather than showing an empty box.
  if (!audited.text) {
    console.warn("[handle-research] verification emptied the brief for user", userId,
      audited.verification.foreignDomains.length ? ("foreign domains: " + audited.verification.foreignDomains.join(",")) : "");
    writeCache(userId, "", [], currentHash, audited.verification).catch(() => {});
    return null;
  }

  writeCache(userId, audited.text, [], currentHash, audited.verification).catch(() => {});
  return {
    researchText: audited.text,
    // [NO-PERPLEXITY-USER-DATA] Session only: returned to this caller,
    // never written to the cache.
    postExcerpts: audited.excerpts,
    verification: audited.verification,
  };
}

// Renders the creator's handles as a plain list for the verifier's
// ground-truth block. Same normalization the research prompt uses, minus
// the URLs — the verifier is checking claims, not visiting pages.
function describeHandles(handles) {
  return Object.keys(handles || {})
    .filter(k => handles[k])
    .map(k => {
      const h = cleanStoredHandle(handles[k]);
      return h ? "  - " + k + ": " + h : null;
    })
    .filter(Boolean)
    .join("\n");
}

// One Claude + web search attempt + parse. Returns null on any failure (API
// error, NO_USEFUL_RESEARCH, or an unparseable/empty reply) so the caller can
// decide whether to retry or give up.
async function attemptResearch(prompt, maxTokens, domains) {
  const tool = { type: WEB_SEARCH_TOOL_TYPE, name: "web_search", max_uses: WEB_SEARCH_MAX_USES };
  if (Array.isArray(domains) && domains.length) tool.allowed_domains = domains;
  const out = await callClaudeWithServerTools({
    prompt,
    model:     RESEARCH_MODEL,
    maxTokens,
    tools:     [tool],
  });
  if (!out || typeof out.text !== "string") return null;
  const rawText = out.text.trim();
  if (!rawText || rawText === "NO_USEFUL_RESEARCH") return null;
  const { description, excerpts } = parseResearchResponse(rawText);
  if (!description) return null;
  return { description, excerpts };
}

// [LISTING-INTAKE] Turns a pasted URL (property listing, product page,
// event page) into a compact factual context block for plan generation.
//
// Strategy: direct fetch from our own server (brokerage sites, Shopify
// pages, most of the open web), fail-open to null so a bad link never
// blocks a plan.
//
// [NO-PERPLEXITY-USER-DATA] The Perplexity fallback for bot-walled pages
// (Zillow, Realtor.com) is gone: VIRL's privacy policy promises Perplexity
// never receives links or other content a user submits. When the direct
// fetch fails the caller gets null and the plan screen asks the user to
// paste the key details instead.
// No new tables — plans regenerate weekly; caching adds state for
// pennies of savings.

import { fetchPageText } from "./page-fetch.js";

const MAX_CONTEXT_CHARS = 4000;

export async function fetchListingContext(rawUrl) {
  let url;
  try {
    const u = new URL(String(rawUrl || "").trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (String(rawUrl).length > 500) return null;
    url = u.toString();
  } catch (e) { return null; }

  // 1. Direct fetch.
  const direct = await fetchPageText(url, MAX_CONTEXT_CHARS);
  if (direct) return { source: "page", url: direct.url, text: direct.text };

  return null;
}

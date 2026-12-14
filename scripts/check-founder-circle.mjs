// scripts/check-founder-circle.mjs
//
// [FC-CLOSE] Guards the Founder Circle close. Enrollment ended at the end of
// Oct 31, 2026 (US Central), and Terms of Service 5.2 says so. Before this
// check existed only the 50-seat cap was enforced, so checkout kept selling
// the tier after the deadline.
//
//   1. isFounderCircleClosed honors the deadline and the env kill switch.
//   2. create-checkout refuses founder_circle when closed, BEFORE any
//      database lookup.
//   3. founder-count reports the tier full + closed when closed.
//   4. index.html mirrors the deadline, gates foundingAvailable on it, and
//      handles the founder_circle_closed error like founder_circle_full.

import { readFileSync } from "node:fs";
import { FOUNDER_CIRCLE_CLOSES_AT, isFounderCircleClosed } from "../api/_lib/founder-circle.js";

let failures = 0;
function assert(cond, msg) { if (!cond) { failures++; console.error("FAIL " + msg); } }

const before = FOUNDER_CIRCLE_CLOSES_AT - 1;
const after  = FOUNDER_CIRCLE_CLOSES_AT;
assert(FOUNDER_CIRCLE_CLOSES_AT === Date.parse("2026-11-01T05:00:00Z"), "deadline is end of Oct 31, 2026 Central");
assert(isFounderCircleClosed(before, {}) === false, "open one millisecond before the deadline");
assert(isFounderCircleClosed(after, {}) === true, "closed at the deadline");
assert(isFounderCircleClosed(before, { FOUNDER_CIRCLE_CLOSED: "true" }) === true, "env switch closes it early");
assert(isFounderCircleClosed(before, { FOUNDER_CIRCLE_CLOSED: "TRUE" }) === true, "env switch is case-insensitive");
assert(isFounderCircleClosed(after, { FOUNDER_CIRCLE_CLOSED: "false" }) === true, "env switch cannot reopen it");

const checkout = readFileSync(new URL("../api/create-checkout.js", import.meta.url), "utf8");
const gate = checkout.indexOf("isFounderCircleClosed()");
const firstLookup = checkout.indexOf("await userHasHeldFounderPosition(");
assert(gate > 0, "create-checkout calls isFounderCircleClosed()");
assert(gate > 0 && firstLookup > 0 && gate < firstLookup, "create-checkout checks closed before any founder lookup");
assert(checkout.includes('error: "founder_circle_closed"'), "create-checkout returns founder_circle_closed");
assert(!/const FOUNDER_CIRCLE_CAP\s*=/.test(checkout), "create-checkout imports the cap instead of redefining it");

const count = readFileSync(new URL("../api/founder-count.js", import.meta.url), "utf8");
assert(count.includes("isFounderCircleClosed()"), "founder-count checks closed");
assert(/closed:\s*true/.test(count) && /isFull:\s*true/.test(count), "founder-count reports isFull + closed");

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const m = html.match(/const FOUNDER_CIRCLE_CLOSES_AT = Date\.parse\("([^"]+)"\)/);
assert(m && Date.parse(m[1]) === FOUNDER_CIRCLE_CLOSES_AT, "index.html deadline matches api/_lib/founder-circle.js");
assert(/var foundingAvailable = founderCircleOpen\(\) &&/.test(html), "foundingAvailable is gated on the deadline");
assert(html.includes('data.error === "founder_circle_closed"'), "checkout retry handles founder_circle_closed");
assert(!html.includes("virl_signup_fc_intent"), "old session key virl_signup_fc_intent is gone");

if (failures) { console.error(failures + " founder-circle check(s) failed"); process.exit(1); }
console.log("founder-circle: ok");

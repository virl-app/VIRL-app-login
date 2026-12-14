// [FC-CLOSE] Single source of truth for whether the Founder Circle is still
// open to new buyers.
//
// The tier was sold as "first 50 paying customers, enroll before Oct 31,
// 2026" (Terms of Service 5.2). Until this file existed only the 50-seat cap
// was enforced, so checkout kept selling the tier after the deadline. The
// tier now closes on whichever comes first:
//   - the enrollment deadline (end of Oct 31, 2026, US Central), or
//   - FOUNDER_CIRCLE_CLOSED=true in the environment (manual kill switch), or
//   - the 50-seat cap (checked by the callers against founding_positions).
//
// Existing members are untouched: their Stripe prices, founding_tier and
// perks stay exactly as they are. This only gates NEW Founder Circle sales.

export const FOUNDER_CIRCLE_CAP = 50;

// Midnight at the end of Oct 31, 2026 in Central time (CDT ended Nov 1,
// so Oct 31 is still UTC-5): 2026-11-01T05:00:00Z.
export const FOUNDER_CIRCLE_CLOSES_AT = Date.parse("2026-11-01T05:00:00Z");

export function isFounderCircleClosed(now = Date.now(), env = process.env) {
  if (env && String(env.FOUNDER_CIRCLE_CLOSED || "").toLowerCase() === "true") return true;
  return now >= FOUNDER_CIRCLE_CLOSES_AT;
}

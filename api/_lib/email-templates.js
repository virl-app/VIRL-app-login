// VIRL email templates. Each export returns `{ subject, html, text }` so the
// send wrapper can render either format. Keep markup simple — many email
// clients strip CSS aggressively. Inline styles only, single-column 600px
// layout, italic-serif headlines (matching the app), navy/blue/coral palette.
//
// ── [PERSONA] Voice classification (Task Group D3) ─────────────────────────
// Every template is exactly ONE voice. A message never mixes them — a plan
// nudge that opens as VIRL and closes as Lauren reads like two people wrote
// it, which is worse than either voice alone.
//
// VIRL voice — the strategist talking to the creator, first person = VIRL.
// Product and lifecycle nudges about the creator's content work. VIRL refers
// to itself as "I", never "VIRL is…". It may point to the humans behind the
// product ("a real person reads every reply") — that's VIRL naming the team,
// not claiming to BE a person, so it stays on-persona.
//   welcome-adjacent lifecycle: profileIncomplete, phase1NoPlan,
//   firstPlanGenerated, weeklyReset,
//   postingReminder, sundayReset, sundayLogNudge, inactive7Day,
//   trialDay7, trialDay11, trialDay13, trialExpired.
//
// Lauren voice — the founder, first person = Lauren, a human. Milestone and
// relationship moments. Refers to VIRL in the third person ("VIRL gets
// sharper"), because here a person is talking ABOUT the product.
//   welcome, subscriptionWelcome, subscriptionCancelled, inactive30Day,
//   referralRewarded, referralMilestone.
//
// Neutral / transactional — NO persona (money, security, legal: the no-
// persona zones). Plain product voice, no first-person strategist, no
// opinions. A strategist with opinions is alarming when confirming a charge.
//   paymentFailed, renewalUpcoming, passwordChanged, accountDeleted,
//   playbookRefreshReport, trendPipelineStale (admin-internal).
//
// When adding a template: classify it here first, then write it in that one
// voice. If it doesn't fit a bucket, it's probably two messages.

const APP_URL          = process.env.APP_URL || "https://app.govirl.ai";
const UNSUBSCRIBE_BASE = `${APP_URL}/api/email/unsubscribe`;

// Footer links — pulled from govirl.ai. Privacy is the live Termly-hosted policy.
const PRIVACY_URL   = "https://app.termly.io/policy-viewer/policy.html?policyUUID=bc2fc2c6-2e38-40d0-9d73-de9941f510d0";
const INSTAGRAM_URL = "https://www.instagram.com/virl_app";
const TIKTOK_URL    = "https://www.tiktok.com/@virlapp";

// CAN-SPAM requires a valid physical postal address in every commercial
// message. Rendered in the HTML footer of every send and in the plain-text
// footer of marketing sends. Registered entity address for VIRL LLC.
const POSTAL_ADDRESS = "VIRL LLC · 501 Union St, Suite 545 · Nashville, TN 37219";

// Wordmark image — "VIRL" rendered in the brand font (Italiana) and served as a
// static asset from the app root, so it's pixel-identical in every email client
// (including Gmail/Outlook, which don't load web fonts). Falls back to alt text.
const WORDMARK_URL      = `${APP_URL}/virl-wordmark.png`;        // white, for navy header band
const WORDMARK_NAVY_URL = `${APP_URL}/virl-wordmark-navy.png`;   // navy, for white footer

// Brand colours mirror index.html's `B` palette.
const COLOR = {
  bg:      "#F8FAFC",
  card:    "#FFFFFF",
  ink:     "#0F172A",
  sub:     "#334155",
  muted:   "#64748B",
  navy:    "#1F3A8A",
  blue:    "#2563EB",
  sky:     "#3B82F6",
  coral:   "#F43F5E",
  border:  "#E2E8F0",
  white:   "#FFFFFF",
};

// Brand tagline — repeated in the header band and the footer so the
// emails read distinctly VIRL even when forwarded.
const BRAND_TAGLINE = "Finally, a strategy that sounds like you.";

// HTML-escape untrusted values (e.g. AI-generated plan-card fields) before
// interpolating them into an email body. Names are sanitized at their fetch
// sites; this covers content that isn't.
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function unsubscribeFooter(unsubscribeToken) {
  // Branded footer block. Always shows the navy tagline + small VIRL
  // mark; unsubscribe link only renders for marketing sends. Account &
  // billing emails still get the brand foot but no unsub.
  const unsubLink = unsubscribeToken
    ? `<a href="${UNSUBSCRIBE_BASE}?t=${encodeURIComponent(unsubscribeToken)}" style="color:${COLOR.muted};text-decoration:underline">Unsubscribe from updates like this</a> &nbsp;·&nbsp; Account &amp; billing emails will still be sent.`
    : `Account &amp; billing receipts only — no unsubscribe needed.`;
  return `
    <tr><td style="padding:32px 32px 28px;border-top:1px solid ${COLOR.border};text-align:center">
      <img src="${WORDMARK_NAVY_URL}" width="63" height="22" alt="VIRL" style="display:block;margin:0 auto 6px;border:0;outline:none;text-decoration:none;height:22px;width:63px">
      <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:11px;color:${COLOR.sky};letter-spacing:0.02em;margin-bottom:16px">${BRAND_TAGLINE}</div>
      <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.8;margin-bottom:12px">
        <a href="${INSTAGRAM_URL}" style="color:${COLOR.navy};text-decoration:none;font-weight:700">Instagram</a>
        &nbsp;·&nbsp;
        <a href="${TIKTOK_URL}" style="color:${COLOR.navy};text-decoration:none;font-weight:700">TikTok</a>
        &nbsp;·&nbsp;
        <a href="${PRIVACY_URL}" style="color:${COLOR.muted};text-decoration:underline">Privacy Policy</a>
      </div>
      <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;color:${COLOR.muted};line-height:1.65">
        ${unsubLink}
      </div>
      <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;color:${COLOR.muted};line-height:1.65;margin-top:10px">
        ${POSTAL_ADDRESS}
      </div>
    </td></tr>`;
}

function unsubscribeFooterText(unsubscribeToken) {
  if (!unsubscribeToken) return "";
  const url = `${UNSUBSCRIBE_BASE}?t=${encodeURIComponent(unsubscribeToken)}`;
  return `\n\n---\nVIRL — ${BRAND_TAGLINE}\nInstagram: ${INSTAGRAM_URL}\nTikTok: ${TIKTOK_URL}\nPrivacy: ${PRIVACY_URL}\nUnsubscribe: ${url}\nAccount & billing emails will still be sent.\n${POSTAL_ADDRESS}`;
}

// Email frame. Every template renders through this so a single-line
// styling change cascades. Constraints: inline styles only (Outlook +
// Gmail strip <style> blocks aggressively), table-based layout for
// older clients, web-safe fonts (Georgia for italic-serif, Helvetica
// for body), 600px max width.
//
// `accent` flips the CTA pill + the eyebrow color from navy/blue (the
// default, used for transactional + neutral emails) to coral (used for
// celebration moments — welcome, first plan, milestone). Pass
// accent: "coral" for those.
function layout({ headline, body, primaryCta, eyebrow, unsubscribeToken, accent }) {
  const accentColor      = accent === "coral" ? COLOR.coral : COLOR.blue;
  const accentEyebrow    = accent === "coral" ? COLOR.coral : COLOR.navy;
  const accentShadowRGB  = accent === "coral" ? "244,63,94" : "37,99,235";

  // Eyebrow/subheading removed per brand direction (Jun 2026) — headers now go
  // straight from the wordmark to the headline. The `eyebrow` arg is retained on
  // each template call but intentionally left unrendered.
  const eyebrowBlock = "";

  const cta = primaryCta
    ? `<tr><td style="padding:8px 36px 36px">
        <a href="${primaryCta.href}" style="display:inline-block;background:${accentColor};color:${COLOR.white};font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;padding:15px 30px;border-radius:99px;box-shadow:0 6px 18px rgba(${accentShadowRGB},0.35)">${primaryCta.label}</a>
      </td></tr>`
    : `<tr><td style="padding:0 36px 32px"></td></tr>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<!-- Wordmark renders as a hosted image (Italiana) in both header and footer,
     so no web font is needed — identical in every client including Gmail. -->
<!-- Force light rendering. Without these, Gmail/Apple Mail/Outlook dark mode
     auto-invert the navy header into a washed-out lavender and flip the white
     "VIRL" wordmark to black (the unprofessional look reported Jun 2026). One
     declaration here cascades to all templates via layout(). -->
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<style>
  :root { color-scheme: only light; supported-color-schemes: only light; }
  body  { color-scheme: only light; }
  /* Outlook.com / Outlook app dark mode repaints colors regardless of the
     hint above — pin the brand colors so the header stays navy + wordmark white. */
  [data-ogsc] .virl-header   { background:${COLOR.navy} !important; }
  [data-ogsc] .virl-wordmark { color:${COLOR.white} !important; }
  [data-ogsc] .virl-card     { background:${COLOR.card} !important; }
</style>
</head>
<body style="margin:0;padding:32px 12px;background:${COLOR.bg};font-family:Helvetica,Arial,sans-serif;color:${COLOR.ink}">
  <table role="presentation" cellpadding="0" cellspacing="0" align="center" width="100%" class="virl-card" style="max-width:600px;background:${COLOR.card};border-radius:18px;overflow:hidden;border:1px solid ${COLOR.border};box-shadow:0 4px 30px rgba(15,23,42,0.06)">
    <!-- Navy header band — mirrors the in-app top nav. VIRL mark + italic tagline. -->
    <tr><td class="virl-header" style="background:${COLOR.navy};padding:22px 36px">
      <img src="${WORDMARK_URL}" width="103" height="36" alt="VIRL" style="display:block;border:0;outline:none;text-decoration:none;height:36px;width:103px;color:${COLOR.white};font-family:'Italiana',Georgia,'Times New Roman',serif;font-size:28px;letter-spacing:0.16em">
    </td></tr>
    ${eyebrowBlock}
    <tr><td style="padding:28px 36px 16px"><div style="font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.2;color:${COLOR.ink};letter-spacing:-0.005em">${headline}</div></td></tr>
    <tr><td style="padding:0 36px 22px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.75;color:${COLOR.sub}">${body}</td></tr>
    ${cta}
    ${unsubscribeFooter(unsubscribeToken)}
  </table>
</body></html>`;
}

// Inline CTA button — same pill as layout()'s primary CTA, but usable mid-body
// when a template needs the button before a closing paragraph (e.g. trialExpired).
function inlineButton({ href, label, accent }) {
  const bg     = accent === "coral" ? COLOR.coral : COLOR.blue;
  const shadow = accent === "coral" ? "244,63,94" : "37,99,235";
  return `<div style="margin:6px 0 22px"><a href="${href}" style="display:inline-block;background:${bg};color:${COLOR.white};font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;padding:15px 30px;border-radius:99px;box-shadow:0 6px 18px rgba(${shadow},0.35)">${label}</a></div>`;
}

// ── Templates ─────────────────────────────────────────────────────────────

// 1. Welcome — fired on first sign-in (and as cron safety net).
export function welcome({ name }) {
  const headline = name ? `Welcome to VIRL, ${name}.` : "Welcome to VIRL.";
  const body = `
    <p style="margin:0 0 12px">You have 14 days and 20 credits per week to put VIRL through its paces — no card needed.</p>
    <p style="margin:0 0 12px">Three things to try first:</p>
    <ol style="margin:0 0 16px;padding-left:18px">
      <li>Finish your creator profile (the more detail, the more the plans sound like <em>you</em>).</li>
      <li>Generate your first weekly plan.</li>
      <li>Run one of your existing photos through VIRL Scan to see how it would score.</li>
    </ol>
    <p style="margin:0">Reply to this email if anything's confusing — a real person reads every reply.</p>`;
  return {
    subject: "Welcome to VIRL — let's build your first plan",
    html:    layout({ eyebrow: "Welcome", accent: "coral", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" } }),
    text:    `${headline}\n\nYou have 14 days and 20 credits per week to put VIRL through its paces — no card needed.\n\nThree things to try first:\n  1. Finish your creator profile.\n  2. Generate your first weekly plan.\n  3. Run a photo through VIRL Scan.\n\nReply to this email if anything's confusing.\n\n${APP_URL}`,
  };
}

// 2. Trial day 11 — three days left, soft urgency.
export function trialDay11({ name, unsubscribeToken }) {
  const headline = "Three days left in your free trial.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", you've" : "You've"} had 11 days with me. Three more before the trial ends.</p>
    <p style="margin:0 0 12px">If I'm earning my keep, the Founder Circle locks in $20/month for life as long as you stay subscribed — first 50 paying members only.</p>
    <p style="margin:0">No pressure if it's not the right fit. Either way, your plans and vault stay safe.</p>`;
  return {
    subject: "3 days left in your VIRL trial",
    html:    layout({ eyebrow: "Reminder", headline, body, primaryCta: { href: `${APP_URL}/?intent=founder&plan=monthly`, label: "Upgrade now" }, unsubscribeToken }),
    text:    `${headline}\n\nYou've had 11 days with me. Three more before the trial ends.\n\nIf I'm earning my keep, the Founder Circle locks in $20/month for life as long as you stay subscribed — first 50 paying members only.\n\n${APP_URL}/?intent=founder&plan=monthly${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 3. Trial day 13 — last day, harder ask.
export function trialDay13({ name, unsubscribeToken }) {
  const headline = "Last day of your VIRL trial.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", today" : "Today"} is day 14 — your trial ends tonight.</p>
    <p style="margin:0 0 12px">If I've been useful, the Founder Circle is still open: $20/mo or $215/yr, locked for life as long as you stay subscribed. First 50 only — the door closes at 50.</p>
    <p style="margin:0">If it's not the fit, that's totally fine — your account stays open, your vault and saved plans are yours to keep.</p>`;
  return {
    subject: "Last day of your VIRL trial",
    html:    layout({ eyebrow: "Last day", accent: "coral", headline, body, primaryCta: { href: `${APP_URL}/?intent=founder&plan=annual`, label: "Claim my spot" }, unsubscribeToken }),
    text:    `${headline}\n\nToday is day 14 — your trial ends tonight.\n\nIf I've been useful, the Founder Circle is still open: $20/mo or $215/yr, locked for life. First 50 only.\n\n${APP_URL}/?intent=founder&plan=annual${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 4. Trial expired — trial is over, soft pitch.
export function trialExpired({ name, unsubscribeToken }) {
  const headline = "Your free trial ended.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", your" : "Your"} 14-day trial is over. Your profile, vault, and saved plans are still here — they don't go anywhere.</p>
    <p style="margin:0 0 16px">If you'd like to keep generating new plans, captions, posts, scripts, and scans, subscribe today.</p>
    ${inlineButton({ href: `${APP_URL}`, label: "Upgrade to Standard" })}
    <p style="margin:0">No hard feelings if not — reply and tell me where I fell short. A real person reads every reply, and that feedback is gold this early.</p>`;
  return {
    subject: "Your VIRL free trial has ended",
    html:    layout({ eyebrow: "Trial ended", headline, body, unsubscribeToken }),
    text:    `${headline}\n\nYour 14-day trial is over. Your profile, vault, and saved plans stay safe.\n\nKeep generating new plans, captions, posts, scripts, and scans on Standard — $25/mo or $249/yr, 150 credits/week.\n\n${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 5. Subscription welcome — fires on Stripe checkout.session.completed.
export function subscriptionWelcome({ name, plan }) {
  const planLabel = plan === "founding" ? "the Founder Circle" : "VIRL Standard";
  const headline = `Welcome to ${planLabel}.`;
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", thank" : "Thank"} you. Your subscription is live and 150 credits a week are now yours.</p>
    <p style="margin:0 0 12px">A few habits that compound on a paid plan:</p>
    <ul style="margin:0 0 16px;padding-left:18px">
      <li>Generate a fresh plan every Monday morning.</li>
      <li>Run VIRL Scan on anything sitting in your camera roll before you delete it.</li>
      <li>Log results on every post — with your permission, VIRL uses them in next week's plan.</li>
    </ul>
    <p style="margin:0">Billing receipts come from Stripe; this is the human note.</p>`;
  return {
    subject: `Welcome to ${planLabel}`,
    html:    layout({ eyebrow: "Welcome aboard", accent: "coral", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" } }),
    text:    `${headline}\n\nThank you. Your subscription is live and 150 credits a week are now yours.\n\nGenerate a fresh plan every Monday, run VIRL Scan often, log results on every post.\n\n${APP_URL}`,
  };
}

// 6. Payment failed — Stripe past_due.
export function paymentFailed({ name }) {
  const headline = "We couldn't charge your card.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", Stripe" : "Stripe"} just told us your most recent charge for VIRL failed.</p>
    <p style="margin:0 0 12px">No drama yet — Stripe will retry over the next few days. If the card needs updating, here's the fastest way:</p>
    <p style="margin:0">Open the app and head to your billing settings, or reply to this email and we'll send a billing-portal link.</p>`;
  return {
    subject: "Payment failed on your VIRL subscription",
    html:    layout({ eyebrow: "Action needed", accent: "coral", headline, body, primaryCta: { href: APP_URL, label: "Update payment" } }),
    text:    `${headline}\n\nStripe just told us your most recent charge for VIRL failed.\n\nStripe will retry. To update your card, open the app or reply for a billing-portal link.\n\n${APP_URL}`,
  };
}

// 7. Subscription cancelled — Stripe customer.subscription.deleted.
export function subscriptionCancelled({ name }) {
  const headline = "Your VIRL subscription was cancelled.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", we" : "We"}'re sorry to see you go.</p>
    <p style="margin:0 0 12px">Your account stays open and your vault, saved plans, and profile are yours to keep — you can resubscribe at any time and pick up exactly where you left off.</p>
    <p style="margin:0">If there's something specific that didn't work, reply to this email. Founder-stage feedback is the most valuable thing you could send us.</p>`;
  return {
    subject: "Sorry to see you go — VIRL subscription cancelled",
    html:    layout({ eyebrow: "Confirmation", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" } }),
    text:    `${headline}\n\nWe're sorry to see you go.\n\nYour account stays open. Vault, saved plans, profile — all yours to keep. Resubscribe any time.\n\nReply to tell us what didn't work — feedback is gold this early.\n\n${APP_URL}`,
  };
}

// 8. Weekly credit-reset reminder — re-engagement nudge for active users.
// Greeting is weekday-neutral: the cron now sends this on each user's own
// credit-reset day (see api/cron/email-triggers.js), which is rarely a Monday.
export function weeklyReset({ name, unsubscribeToken }) {
  const headline = "New week. Want your plan?";
  const body = `
    <p style="margin:0 0 12px">New week. Give me 60 seconds and I'll have your next seven days planned before the week gets ahead of you.</p>
    <p style="margin:0 0 12px">The earlier you generate it, the more room you have to actually post it. That's the whole game.</p>
    <p style="margin:0">If your audience grew last week, or anything changed about how you sound, update your profile first and I'll fold it in.</p>`;
  return {
    subject: "New week — ready to plan it?",
    html:    layout({ eyebrow: "Fresh week", headline, body, primaryCta: { href: APP_URL, label: "Generate this week's plan" }, unsubscribeToken }),
    text:    `${headline}\n\nNew week. Give me 60 seconds and I'll have your next seven days planned.\n\nThe earlier you generate it, the more room you have to post it.\n\n${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 9. Playbook refresh report — admin-only notification fired by the monthly
// playbook-refresh cron.
//
// [PLAYBOOK-ALERT] This used to be a drafts-only email, sent only when
// `drafted > 0`. `errored` was counted, returned in the cron's JSON response,
// and never shown to a human — so from outside, "research found no changes
// this month" and "research has been broken since April" produced exactly the
// same observable: no email. The playbook is the strategist half's whole
// platform layer, and it could rot for a year without anyone noticing.
//
// So the email is now a RUN REPORT, and silence means the run genuinely had
// nothing to say. Three things can put it in the inbox, in the order the
// subject line reflects: a platform errored, drafts are waiting, or drafts
// have been waiting too long. Failures lead, because a failure is the one
// state nobody would otherwise go looking for.
export function playbookRefreshReport({ drafted, summaries, errored, errors, stalePending, stalePendingDays }) {
  const draftCount  = drafted || 0;
  const errorCount  = errored || 0;
  const staleCount  = stalePending || 0;
  const staleDays   = stalePendingDays || 0;

  const headline = errorCount > 0
    ? (errorCount === 1
        ? "One platform failed this month's playbook research."
        : `${errorCount} platforms failed this month's playbook research.`)
    : (draftCount > 0
        ? (draftCount === 1
            ? "One playbook draft is ready for review."
            : `${draftCount} playbook drafts are ready for review.`)
        : "Playbook drafts are still waiting on you.");

  const subject = errorCount > 0
    ? `VIRL playbook research failed on ${errorCount} platform${errorCount === 1 ? "" : "s"}`
    : (draftCount > 0
        ? `${draftCount} VIRL playbook draft${draftCount === 1 ? "" : "s"} pending`
        : `${staleCount} VIRL playbook draft${staleCount === 1 ? "" : "s"} waiting ${staleDays}+ days`);

  const errorList = (errors || [])
    .map(e => `<li style="margin:6px 0"><strong>${esc(e.platform)}:</strong> ${esc(e.reason || "research returned nothing usable")}</li>`)
    .join("");
  const errorText = (errors || [])
    .map(e => `  - ${e.platform}: ${e.reason || "research returned nothing usable"}`)
    .join("\n");
  const summaryList = (summaries || [])
    .map(s => `<li style="margin:6px 0"><strong>${esc(s.platform)}:</strong> ${esc(s.summary || "Updates proposed.")}</li>`)
    .join("");
  const summaryText = (summaries || [])
    .map(s => `  - ${s.platform}: ${s.summary || "Updates proposed."}`)
    .join("\n");

  const errorBlock = errorCount > 0 ? `
    <p style="margin:0 0 8px"><strong style="color:${COLOR.coral}">Research failed on ${errorCount} platform${errorCount === 1 ? "" : "s"}.</strong> Those platforms kept their existing playbook rows, which now go another month unverified. Prompts stop calling a row authoritative once it passes 90 days.</p>
    ${errorList ? `<ul style="margin:0 0 16px;padding-left:18px">${errorList}</ul>` : ""}` : "";

  const draftBlock = draftCount > 0 ? `
    <p style="margin:0 0 8px">${draftCount === 1 ? "One change was" : `${draftCount} changes were`} surfaced from trusted sources and staged for review before reaching the LLM.</p>
    ${summaryList ? `<ul style="margin:0 0 16px;padding-left:18px">${summaryList}</ul>` : ""}` : "";

  const staleBlock = staleCount > 0 ? `
    <p style="margin:0 0 12px"><strong>${staleCount} draft${staleCount === 1 ? " has" : "s have"} been pending for ${staleDays}+ days.</strong> An unapproved draft changes nothing — the live playbook keeps serving the old values and ages toward the staleness threshold as if the research never ran.</p>` : "";

  const body = `${errorBlock}${draftBlock}${staleBlock}
    <p style="margin:0">Open the Dashboard to approve or reject each draft. Drafts that aren't approved stay archived without affecting the live playbook.</p>`;

  return {
    subject,
    html: layout({ eyebrow: "Admin", headline, body, primaryCta: { href: APP_URL + "/?tab=admin", label: "Review drafts" } }),
    text: `${headline}\n\n`
      + (errorCount > 0 ? `Research failed on ${errorCount} platform(s) — those rows go another month unverified:\n${errorText}\n\n` : "")
      + (draftCount > 0 ? `Drafts staged:\n${summaryText}\n\n` : "")
      + (staleCount > 0 ? `${staleCount} draft(s) pending ${staleDays}+ days — an unapproved draft changes nothing.\n\n` : "")
      + `Open ${APP_URL} → Dashboard to review.`,
  };
}

// 9b. Trend pipeline stale — admin-only, fired by the daily trend-health cron.
//
// [TREND-HEALTH] Written to be actionable at a glance from a phone: the
// subject line carries the state, and the body leads with what creators are
// experiencing right now rather than with which system failed. The eight-day
// outage this exists to prevent was invisible precisely because the only
// symptom lived in a log line.
export function trendPipelineStale({
  observedAge, legacyAge, observedStale, legacyStale, bothDark,
  // [DARK-VS-LAGGING] Dark = past the age at which loadLegacyTrends returns
  // nothing, so the surface really is empty. Lagging = merely overdue, still
  // being served. Optional so existing callers keep their current behaviour.
  partialDark = false, darkPlatforms = [], segmentCover = false,
  laggingPlatforms, totalPlatforms,
  observedThreshold, legacyThreshold,
  observedDormant = false,
  // [SEGMENT-HEALTH] Optional — omitted by callers that only check freshness.
  segmentTierDown = false, segmentThin = false,
  segmentExpected = null, segmentProductive = null,
  segmentBarren = [], segmentBarrenCount = 0,
  // [JSON-RETRY] Newest error trends-refresh recorded ({ message, platform,
  // segment, stage, at }) or null. When present it REPLACES the generic
  // "most likely causes" guidance for any research-side alert: the cron knows
  // what broke, so the email says that rather than guessing.
  lastRefreshError = null,
}) {
  const lagging = Array.isArray(laggingPlatforms) ? laggingPlatforms : [];
  const dark = Array.isArray(darkPlatforms) ? darkPlatforms : [];
  const allLagging = totalPlatforms ? lagging.length >= totalPlatforms : false;
  const age = (d) => (d === null ? "no data at all" : d === 1 ? "1 day old" : `${d} days old`);
  const segmentDegraded = segmentTierDown || segmentThin;
  const barren = Array.isArray(segmentBarren) ? segmentBarren : [];
  // A degraded segment tier is a real regression in quality and NOT an outage —
  // creators still get trends, just platform-wide ones instead of their own
  // industry's. It therefore never claims the headline while an actual dark
  // pipeline is in play, and it never uses outage language.
  const segmentOnly = segmentDegraded && !observedStale && !legacyStale;
  // Only the observed ingest is in trouble — a trends-refresh error is not
  // its cause, so the ingest guidance stays.
  const ingestOnly = observedStale && !observedDormant && !legacyStale && !segmentDegraded;
  const refreshErr = (!ingestOnly && lastRefreshError && lastRefreshError.message) ? lastRefreshError : null;
  const refreshErrWhere = refreshErr
    ? [refreshErr.platform, refreshErr.segment || (refreshErr.platform ? "global" : null)].filter(Boolean).join("/")
    : "";
  const refreshErrWhen = refreshErr && refreshErr.at && !Number.isNaN(Date.parse(refreshErr.at))
    ? new Date(refreshErr.at).toISOString().replace("T", " ").slice(0, 16) + " UTC"
    : "";
  const refreshErrMeta = [refreshErrWhere, refreshErr && refreshErr.stage ? `stage: ${refreshErr.stage}` : "", refreshErrWhen]
    .filter(Boolean).join(", ");

  // A partial legacy outage names the platforms, because "LinkedIn stopped"
  // and "everything stopped" need different reactions and the subject line is
  // often all that gets read.
  const headline = bothDark
    ? (observedDormant
        ? "The weekly trend research has aged out — plans are running without trends."
        : "Both trend sources are stale — plans are running without trends.")
    : partialDark
      ? (segmentCover
          ? `${dark.join(", ")} has no research of its own left — plans there are running on borrowed TikTok signal.`
          : `Trend data has gone dark on ${dark.join(", ")}.`)
    : observedStale
      ? "The trend ingest has stopped updating."
      : segmentOnly
        ? (segmentTierDown
            ? "The per-segment trend research has stopped running."
            : "Per-segment trend research is coming back mostly empty.")
        : allLagging || lagging.length === 0
          ? "The weekly trend research has stopped updating."
          : `Weekly trend research has stalled on ${lagging.join(", ")}.`;

  const subject = bothDark
    ? "VIRL: no trend data reaching plans"
    : partialDark
      ? (segmentCover
          ? `VIRL: ${dark.join(", ")} running on borrowed trends`
          : `VIRL: no trends reaching ${dark.join(", ")}`)
    : observedStale
      ? `VIRL trend ingest stale (${age(observedAge)})`
      : segmentOnly
        ? (segmentTierDown
            ? "VIRL per-segment research not running"
            : `VIRL per-segment research thin (${segmentProductive}/${segmentExpected} producing)`)
        : allLagging || lagging.length === 0
          ? `VIRL trend research stale (${age(legacyAge)})`
          : `VIRL trend research stalled: ${lagging.join(", ")}`;

  // Creator impact first. Which pipeline broke is the second question.
  const impact = bothDark
    ? `<p style="margin:0 0 12px"><strong style="color:${COLOR.coral}">Every generation surface is currently showing the "no trends this week" state.</strong> Creators are getting plans, captions, and scans built with no trend grounding at all.</p>`
    : partialDark
      ? (segmentCover
          ? `<p style="margin:0 0 12px"><strong style="color:${COLOR.coral}">Creators on ${esc(dark.join(", "))} have no research for their own platform inside the serving window.</strong> They are not dark: a segment row is the one thing that crosses platforms, so they are being served their industry's <strong>TikTok</strong> research borrowed across &mdash; grounded in the right industry on the wrong platform, until the next research run lands. Creators on the other platforms still have current research.</p>`
          : `<p style="margin:0 0 12px"><strong style="color:${COLOR.coral}">Creators on ${esc(dark.join(", "))} are seeing the "no trends this week" state.</strong> Their platform's research has aged out of the serving window and the segment tier has nothing to lend across, so those surfaces have nothing left to ground on. Creators on the other platforms still have current research.</p>`)
    : segmentOnly
      ? `<p style="margin:0 0 12px">Creators are still getting trends and nothing is dark — but ${segmentTierDown ? "the per-segment research is not running at all" : `only ${segmentProductive} of ${segmentExpected} segment/platform pairs came back with anything`}, so the affected creators are being served <strong>platform-wide research instead of their own industry's</strong>. That is the difference the segment tier exists to make, and it is quietly not being made.</p>`
      : observedStale
      ? `<p style="margin:0 0 12px">Creators are still getting trends — the weekly research fallback is covering it. But the observed pipeline is the one that carries live platform signal, and it is not recovering on its own.</p>`
      : (lagging.length && !allLagging)
        ? `<p style="margin:0 0 12px">Creators on <strong>${esc(lagging.join(", "))}</strong> are the ones affected — their fallback trend data has stopped refreshing while the other platforms keep updating. Everyone else is unaffected.</p>`
        : observedDormant
          ? `<p style="margin:0 0 12px">The weekly research is the only trend source feeding plans now. Creators still have trends until it ages past 14 days, then every surface goes to the "no trends this week" state.</p>`
          : `<p style="margin:0 0 12px">The observed pipeline is still current, so plans are fine. The weekly research is the fallback behind it, and with it stale there is no safety net if the ingest stops too.</p>`;

  const rows = [
    observedDormant
      ? `<li style="margin:6px 0"><strong>Observed ingest</strong> (trend_items): dormant since the vendor was dropped on 2026-07-30 &mdash; not monitored</li>`
      : `<li style="margin:6px 0"><strong>Observed ingest</strong> (trend_items, Mon + Thu): ${esc(age(observedAge))}${observedStale ? ` &mdash; past the ${observedThreshold}-day threshold` : " &mdash; healthy"}</li>`,
    `<li style="margin:6px 0"><strong>Weekly research</strong> (trends, Saturdays), oldest platform: ${esc(age(legacyAge))}${legacyStale ? ` &mdash; past the ${legacyThreshold}-day threshold` : " &mdash; healthy"}</li>`,
    lagging.length
      ? `<li style="margin:6px 0"><strong>Platforms not refreshing:</strong> ${esc(lagging.join(", "))}${totalPlatforms ? ` (${lagging.length} of ${totalPlatforms})` : ""}</li>`
      : "",
    // [SEGMENT-HEALTH] Reported as a production count, never as an age. These
    // rows are typically written on time and simply empty, so a freshness
    // figure here would read as reassurance about the exact thing that failed.
    segmentDegraded
      ? `<li style="margin:6px 0"><strong>Per-segment research:</strong> ${segmentTierDown
          ? "no rows written at all"
          : `${segmentProductive} of ${segmentExpected} pairs produced items`}${
          barren.length ? ` &mdash; empty: ${esc(barren.join(", "))}${segmentBarrenCount > barren.length ? `, +${segmentBarrenCount - barren.length} more` : ""}` : ""}</li>`
      : "",
  ].join("");

  const body = `${impact}
    <ul style="margin:0 0 16px;padding-left:18px">${rows}</ul>
    ${observedDormant
      ? `<p style="margin:0 0 12px">Generation serves weekly research for up to 14 days, and this alert fires at ${legacyThreshold}, so there are roughly four days of runway before creators feel it.</p>`
      : `<p style="margin:0 0 12px">Generation refuses any trend older than 7 days, so the observed threshold is set to warn with roughly two days of runway before creators feel it.</p>`}
    ${refreshErr
      ? `<p style="margin:0 0 6px"><strong>Last trends-refresh error</strong>${refreshErrMeta ? ` (${esc(refreshErrMeta)})` : ""}:</p>
         <p style="margin:0;font-family:monospace;font-size:13px;white-space:pre-wrap;word-break:break-word">${esc(refreshErr.message)}</p>`
      : segmentOnly
      ? `<p style="margin:0">Most likely cause: the research prompt, not the plumbing &mdash; these rows are usually written on schedule and simply come back with an empty items list, and the model states its reason in <code>trends.summary</code>. Read that column for the affected pairs before changing anything.</p>`
      : observedDormant
        ? `<p style="margin:0">Most likely causes: the Perplexity key expired or ran out of credit, the Saturday trends-refresh cron stopped firing, or trends-refresh is erroring before it writes. Check the /api/cron/trends-refresh logs for Saturday 07:00 UTC first.</p>`
        : `<p style="margin:0">Most likely causes: the trend vendor token expired or hit its quota, the scheduled job stopped firing, or the ingest function is erroring before it writes. Check the ingest logs first &mdash; an empty run logs "ALL ADAPTERS RETURNED EMPTY" and then exits without writing.</p>`}`;

  const textLines = [
    headline,
    "",
    bothDark
      ? "Every generation surface is showing the no-trends state right now."
      : partialDark
        ? (segmentCover
            ? `Creators on ${dark.join(", ")} have no research for their own platform inside the serving window. They are not dark — they are being served their industry's TikTok research borrowed across (a segment row is the one thing that crosses platforms), so their plans are grounded in the right industry on the wrong platform until the next research run. The other platforms still have current research.`
            : `Creators on ${dark.join(", ")} are seeing the no-trends state — their platform's research has aged out of the serving window and the segment tier has nothing to lend across. The other platforms still have current research.`)
      : observedStale
        ? "Creators still have trends via the weekly research fallback, but the observed pipeline is not recovering."
        : segmentOnly
          ? `Nothing is stale and nothing is dark. ${segmentTierDown
              ? "The per-segment research is not running at all"
              : `Only ${segmentProductive} of ${segmentExpected} segment/platform pairs came back with anything`}, so those creators are being served platform-wide research instead of their own industry's.`
          : (lagging.length && !allLagging)
            ? `Creators on ${lagging.join(", ")} are the ones affected — their fallback data has stopped refreshing while the other platforms keep updating.`
            : observedDormant
              ? "The weekly research is the only trend source now. Creators keep trends until it ages past 14 days."
              : "Plans are fine; the fallback behind them is stale.",
    "",
    observedDormant
      ? "Observed ingest (trend_items): dormant since the vendor was dropped on 2026-07-30 — not monitored"
      : `Observed ingest (trend_items, Mon + Thu): ${age(observedAge)}${observedStale ? ` — past the ${observedThreshold}-day threshold` : " — healthy"}`,
    `Weekly research (trends, Saturdays), oldest platform: ${age(legacyAge)}${legacyStale ? ` — past the ${legacyThreshold}-day threshold` : " — healthy"}`,
    lagging.length ? `Platforms not refreshing: ${lagging.join(", ")}${totalPlatforms ? ` (${lagging.length} of ${totalPlatforms})` : ""}` : "",
    segmentDegraded
      ? `Per-segment research: ${segmentTierDown ? "no rows written at all" : `${segmentProductive} of ${segmentExpected} pairs produced items`}${barren.length ? ` — empty: ${barren.join(", ")}${segmentBarrenCount > barren.length ? `, +${segmentBarrenCount - barren.length} more` : ""}` : ""}`
      : "",
    "",
    refreshErr
      ? `Last trends-refresh error${refreshErrMeta ? ` (${refreshErrMeta})` : ""}: ${refreshErr.message}`
      : segmentOnly
      ? "These rows are usually written on time and simply come back empty — read trends.summary for the affected pairs, the model states its reason there."
      : observedDormant
        ? "Check the /api/cron/trends-refresh logs for Saturday 07:00 UTC first: an expired Perplexity key, a cron that stopped firing, or an error before the write."
        : 'Check the ingest logs first — an empty run logs "ALL ADAPTERS RETURNED EMPTY" and exits without writing.',
  ].join("\n");

  return {
    subject,
    html: layout({
      eyebrow: "Admin",
      headline,
      body,
      accent: (bothDark || partialDark) ? "coral" : undefined,
      primaryCta: { href: APP_URL + "/?tab=admin", label: "Open the dashboard" },
    }),
    text: textLines,
  };
}

// 10a. Signed up but never completed the Creator Profile — the earliest
// activation nudge. [ACTIVATION-GAP] phase1NoPlan below only fires once a
// profile name exists, so the creator who signs up and stops immediately —
// the one furthest from converting and most in need of a push — received
// nothing at all. This is that person's email. VIRL voice.
export function profileIncomplete({ name, unsubscribeToken }) {
  const headline = "You're five minutes from your first week of content.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", you" : "You"}'ve got an account, but I don't know anything about you yet — so there's nothing I can plan.</p>
    <p style="margin:0 0 12px">Your Creator Profile takes about five minutes: your platforms, your niche, your goal, and how you actually sound. That's the difference between generic content and a week that sounds like you.</p>
    <p style="margin:0">Once it's saved, your first 7-day plan takes about 60 seconds.</p>`;
  return {
    subject: "Set up your VIRL profile — about five minutes",
    html:    layout({ eyebrow: "Getting started", headline, body, primaryCta: { href: APP_URL + "/?tab=profile", label: "Set up my profile" }, unsubscribeToken }),
    text:    `${headline}\n\nYou've got an account, but I don't know anything about you yet — so there's nothing I can plan.\n\nYour Creator Profile takes about five minutes: your platforms, your niche, your goal, and how you actually sound.\n\nOnce it's saved, your first 7-day plan takes about 60 seconds.\n\n${APP_URL}/?tab=profile${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 10. Profile saved, no plan generated within 24h — activation nudge.
export function phase1NoPlan({ name, unsubscribeToken }) {
  const headline = "Your profile's set. Now let me build your week.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", you" : "You"}'ve given me the foundation. The next step is the one that pays off — your first 7-day plan.</p>
    <p style="margin:0 0 12px">It takes about 60 seconds. I write it in your voice, scoped to your audience, timed to each platform's peak window.</p>
    <p style="margin:0">If something's stopping you from hitting generate, reply and tell me — a real person reads every reply.</p>`;
  return {
    subject: "Your VIRL profile's set — generate your first plan",
    html:    layout({ eyebrow: "Activation", headline, body, primaryCta: { href: APP_URL + "/?tab=plan", label: "Generate my first plan" }, unsubscribeToken }),
    text:    `${headline}\n\nYou've given VIRL the foundation. Generating your first plan is the next step.\n\nTakes about 60 seconds.\n\n${APP_URL}/?tab=plan${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 11. First plan generated — onboarding reinforcement, fired inline by /api/chat.
export function firstPlanGenerated({ name }) {
  const headline = name ? `Your first plan, ${name}.` : "Your first plan.";
  const body = `
    <p style="margin:0 0 12px">It's live. A few things to know now that you have one:</p>
    <ul style="margin:0 0 16px;padding-left:18px">
      <li><strong>Save the posts you love</strong> to your Vault — with your permission, I use them as voice references in next week's plan.</li>
      <li><strong>Generate scripts</strong> from any plan card. The hook, sections, and CTA all stay in your voice.</li>
      <li><strong>Log results after you post</strong> (views, likes, saves). With your permission, I read them when I plan your next week.</li>
    </ul>
    <p style="margin:0">Plans reset Monday morning. Until then, this one's yours to refine and ship.</p>`;
  return {
    subject: "Your first VIRL plan, decoded",
    html:    layout({ eyebrow: "Milestone", accent: "coral", headline, body, primaryCta: { href: APP_URL + "/?tab=plan", label: "Open the plan" } }),
    text:    `${headline}\n\nIt's live. Save posts you love to your Vault, generate scripts from any card, and log results once you post.\n\nPlans reset Monday morning.\n\n${APP_URL}/?tab=plan`,
  };
}

// 12. 7-day inactivity — re-engagement.
export function inactive7Day({ name, unsubscribeToken }) {
  const headline = "Your VIRL plan's been waiting.";
  const body = `
    <p style="margin:0 0 12px">${name ? "Hey " + name + " — it" : "It"}'s been a week since you signed in. Your plan, vault, and saved scripts are still here exactly as you left them.</p>
    <p style="margin:0 0 12px">If life got in the way, no judgment. If something didn't click, reply and tell me — a real person reads every reply.</p>
    <p style="margin:0">Otherwise, the Monday reset is right around the corner. Give me 60 seconds and I'll put a fresh week on your calendar.</p>`;
  return {
    subject: "Your VIRL plan is waiting",
    html:    layout({ eyebrow: "Check-in", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" }, unsubscribeToken }),
    text:    `${headline}\n\nA week since you signed in. Your plan, vault, and saved scripts are still here.\n\n${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 13. Sunday batch-log nudge — mirrors the in-app SundayLogModal for users
// who didn't open the app on Sunday. Marketing-opt-out-able.
export function sundayLogNudge({ name, unloggedCount, unsubscribeToken }) {
  const noun = unloggedCount === 1 ? "post" : "posts";
  const headline = "How did this week land?";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", you" : "You"} have ${unloggedCount} ${noun} from this week's plan that ${unloggedCount === 1 ? "still needs" : "still need"} results logged. It takes 90 seconds.</p>
    <p style="margin:0 0 12px">Why it's worth it: with your permission, I read these numbers when I write next week's plan, so it leans on what worked for <em>your</em> audience.</p>
    <p style="margin:0">Plans reset tomorrow morning, so this is the last good window to log this week.</p>`;
  return {
    subject: `Log this week's ${noun} — ${unloggedCount} pending`,
    html:    layout({ eyebrow: "Weekly wrap", headline, body, primaryCta: { href: APP_URL + "/?tab=results", label: "Log results" }, unsubscribeToken }),
    text:    `${headline}\n\nYou have ${unloggedCount} ${noun} from this week's plan that need results logged. Takes 90 seconds.\n\nTell me how they landed and I'll use it in next week's plan.\n\n${APP_URL}/?tab=results${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 13b. Daily posting reminder — today's scheduled posts from the creator's
// active plan. Fired by the daily cron ONLY on days that actually have cards
// (rest days send nothing). Marketing/opt-out-able with an unsubscribe footer.
// Card fields (title/platform/time) are AI-generated, so they're esc()'d.
// Renders the shared "card row" list used by postingReminder and
// sundayReset — identical markup so the two emails feel like one family.
function reminderCardRows(list) {
  return list.map(c => {
    const meta = [c.platform, c.postTime].filter(Boolean).map(esc).join(" &middot; ");
    return `<tr><td style="padding:12px 14px;border:1px solid ${COLOR.border};border-radius:10px;background:${COLOR.bg}">`
      + (meta ? `<div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${COLOR.navy};margin-bottom:4px">${meta}</div>` : "")
      + `<div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;color:${COLOR.ink};line-height:1.3">${esc(c.title)}</div>`
      + `</td></tr>`;
  }).join(`<tr><td style="height:8px;line-height:8px;font-size:8px">&nbsp;</td></tr>`);
}

// Evening-before reminder: sent ~6:30 PM CT listing TOMORROW's scheduled
// posts, so the creator can prep tonight (film, write, batch) instead of
// learning about a 7 AM slot at 9 AM. The moment-of alerts are the
// calendar export's job; this email's job is the night-before prep.
export function postingReminder({ name, cards, unsubscribeToken }) {
  const list  = Array.isArray(cards) ? cards.filter(c => c && c.title) : [];
  const count = list.length;
  const headline = count === 1 ? "One post on deck tomorrow." : `${count} posts on deck tomorrow.`;
  const items = reminderCardRows(list);
  const body = `
    <p style="margin:0 0 14px">${name ? name + ", here" : "Here"}'s what I've got on your plan for tomorrow. Tonight's the easy window to prep — the times below are when your audience is most active.</p>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 8px">${items}</table>`;
  const textLines = list.map(c => {
    const meta = [c.platform, c.postTime].filter(Boolean).join(" · ");
    return "  • " + (meta ? meta + " — " : "") + c.title;
  }).join("\n");
  return {
    subject: count === 1 ? "Tomorrow's post, from your plan" : `Tomorrow's ${count} posts, from your plan`,
    html:    layout({ eyebrow: "Tomorrow", accent: "coral", headline, body, primaryCta: { href: APP_URL + "/?tab=plan", label: "Open tomorrow's plan" }, unsubscribeToken }),
    text:    `${headline}\n\nHere's what I've got on your plan for tomorrow:\n\n${textLines}\n\n${APP_URL}/?tab=plan${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// Sunday-evening reset — replaces the standalone Sunday-morning log nudge.
// One email that closes last week (unlogged results) and opens next week
// (Monday's posts if a plan exists, or a build-your-week nudge if not).
// Same layout/CTA family as postingReminder.
export function sundayReset({ name, unloggedCount, cards, hasPlan, unsubscribeToken }) {
  const list  = Array.isArray(cards) ? cards.filter(c => c && c.title) : [];
  const logged   = Number(unloggedCount) > 0;
  const headline = hasPlan
    ? (list.length ? "Your week starts tomorrow." : "Fresh week, tomorrow's a rest day.")
    : "Next week isn't planned yet.";
  let body = `<p style="margin:0 0 14px">${name ? name + ", a" : "A"} two-minute Sunday reset:</p>`;
  if (logged) {
    body += `<p style="margin:0 0 14px"><strong>Close out last week.</strong> ${unloggedCount} post${Number(unloggedCount) === 1 ? "" : "s"} still need${Number(unloggedCount) === 1 ? "s" : ""} results logged — I use them in next week's plan when you allow it.</p>`;
  }
  if (hasPlan && list.length) {
    body += `<p style="margin:0 0 10px"><strong>Open next week.</strong> Here's Monday:</p>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 8px">${reminderCardRows(list)}</table>`;
  } else if (!hasPlan) {
    body += `<p style="margin:0 0 14px"><strong>Open next week.</strong> Your strategy for the week takes about 60 seconds to build — do it tonight and Monday runs itself.</p>`;
  }
  const cta = hasPlan
    ? { href: APP_URL + "/?tab=plan", label: "Open your plan" }
    : { href: APP_URL + "/?tab=plan", label: "Build next week's plan" };
  const textParts = [];
  if (logged) textParts.push(`Close out last week: ${unloggedCount} post(s) still need results logged.`);
  if (hasPlan && list.length) textParts.push("Monday:\n" + list.map(c => {
    const meta = [c.platform, c.postTime].filter(Boolean).join(" · ");
    return "  • " + (meta ? meta + " — " : "") + c.title;
  }).join("\n"));
  if (!hasPlan) textParts.push("Next week isn't planned yet — it takes about 60 seconds to build.");
  return {
    subject: hasPlan ? "Sunday reset: close last week, open next week" : "60 seconds tonight sets up your whole week",
    html:    layout({ eyebrow: "Sunday reset", accent: "coral", headline, body, primaryCta: cta, unsubscribeToken }),
    text:    `${headline}\n\n${textParts.join("\n\n")}\n\n${APP_URL}/?tab=plan${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 14. Trial day 7 mid-trial check-in — friendly, no urgency yet.
export function trialDay7({ name, unsubscribeToken }) {
  const headline = "One week in.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", you" : "You"}'re halfway through the free trial. Here's what most creators figure out by day 7: the saved-to-vault loop is where I actually start working. Once I have 3-5 saved posts to reference, the next plan starts feeling pointed.</p>
    <p style="margin:0 0 12px">If you haven't yet, two quick things to try this week:</p>
    <ul style="margin:0 0 16px;padding-left:18px">
      <li><strong>Save 3 posts</strong> from your plan to your vault. I'll weight similar styles higher next time.</li>
      <li><strong>Log results</strong> on anything you've actually posted. With your permission, I read them when I plan your next week.</li>
    </ul>
    <p style="margin:0">If something's not clicking, reply — a real person reads every one.</p>`;
  return {
    subject: "What makes week two better",
    html:    layout({ eyebrow: "Mid-trial", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" }, unsubscribeToken }),
    text:    `${headline}\n\nYou're halfway through the trial. Two things to try this week: save 3 posts to your vault, and log results on anything you've posted — I use both in your next plan when you allow it.\n\n${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 15. 30-day inactivity — softer than 7-day, more honest.
export function inactive30Day({ name, unsubscribeToken }) {
  const headline = "Honest check-in.";
  const body = `
    <p style="margin:0 0 12px">${name ? "Hey " + name + " — it" : "It"}'s been 30 days since you last opened VIRL. Either life got in the way (totally fine) or VIRL didn't end up clicking. I'd love to know which.</p>
    <p style="margin:0 0 12px">If something specific bounced you, reply with one line — even a curt one. That kind of feedback at this stage shapes what VIRL becomes.</p>
    <p style="margin:0">If you do come back: your vault, profile, and any saved scripts are exactly where you left them.</p>`;
  return {
    subject: "Did VIRL drop the ball?",
    html:    layout({ eyebrow: "Check-in", headline, body, primaryCta: { href: APP_URL, label: "Reopen VIRL" }, unsubscribeToken }),
    text:    `${headline}\n\nIt's been 30 days since you last opened VIRL. If something bounced you, reply with one line — that feedback shapes what VIRL becomes.\n\nIf you do come back: vault, profile, saved scripts all where you left them.\n\n${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 16. Renewal upcoming — fired by Stripe's invoice.upcoming webhook.
// Transparency cuts down "I didn't know I'd be charged" support tickets.
export function renewalUpcoming({ name, plan, amountUsd, renewalDate }) {
  const planLabel = plan === "founding" ? "Founder Circle" : plan === "pro" ? "Pro" : "Standard";
  const headline = "Heads up — your VIRL renews soon.";
  const dateText = renewalDate ? new Date(renewalDate).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "shortly";
  const amountText = amountUsd ? `$${amountUsd.toFixed(2)}` : "your usual rate";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", a" : "A"} quick heads-up: your VIRL ${planLabel} subscription renews on <strong>${dateText}</strong> at ${amountText}.</p>
    <p style="margin:0 0 12px">Nothing you need to do — same card, same plan, same 150 credits/week. This is just a transparency note so the charge isn't a surprise.</p>
    <p style="margin:0">If you'd like to make changes (cancel, switch annual ↔ monthly, update your card), open the app's billing settings or reply and I'll sort it.</p>`;
  return {
    subject: `VIRL ${planLabel} renews ${dateText}`,
    html:    layout({ eyebrow: "Heads up", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" } }),
    text:    `${headline}\n\nYour VIRL ${planLabel} subscription renews on ${dateText} at ${amountText}.\n\nNothing you need to do — this is just a transparency note. To change anything, open the app's billing settings or reply.\n\n${APP_URL}`,
  };
}

// 17. Account deleted — last email the address gets from VIRL. Trust signal.
// [CX-FIX 1] Sent whenever a user changes their password — both the
// "forgot password" recovery flow and the (future) signed-in change-
// password flow trigger this. Security best practice: if an attacker
// compromised the account and reset the password, the rightful owner
// sees this email and can react. Supabase doesn't send this on its own.
export function passwordChanged({ name }) {
  const headline = "Your VIRL password was just changed.";
  const greeting = name ? `${name},` : "Hi,";
  const body = `
    <p style="margin:0 0 12px">${greeting} the password on your VIRL account was just updated.</p>
    <p style="margin:0 0 12px">If this was you, no action needed.</p>
    <p style="margin:0 0 16px"><strong>If it wasn't you</strong>, reply to this email immediately so we can secure your account.</p>
    <p style="margin:0;color:#6B7280;font-size:12px">For your reference, this notification is sent automatically every time the password changes.</p>`;
  return {
    subject: "Your VIRL password was changed",
    html:    layout({ eyebrow: "Security", headline, body }),
    text:    `${headline}\n\n${greeting} the password on your VIRL account was just updated.\n\nIf this was you, no action needed.\n\nIf it wasn't you, reply to this email immediately so we can secure your account.`,
  };
}

export function accountDeleted({ name }) {
  const headline = "Your VIRL account is closed.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", we've" : "We've"} closed your VIRL account and deleted your data:</p>
    <ul style="margin:0 0 16px;padding-left:18px">
      <li>Your auth record</li>
      <li>Your profile, vault, and saved plans</li>
      <li>Your weekly credits and trial state</li>
      <li>Your activity history</li>
    </ul>
    <p style="margin:0 0 12px">Your Stripe billing history (invoices, payment methods) is governed by Stripe's retention policy and is outside our control.</p>
    <p style="margin:0">If this wasn't you, reply immediately. Otherwise, thanks for trying VIRL.</p>`;
  return {
    subject: "VIRL account closed",
    html:    layout({ eyebrow: "Receipt", headline, body }),
    text:    `${headline}\n\nWe've closed your account and deleted your auth record, profile, vault, saved plans, credits, trial state, and activity history.\n\nStripe billing history is governed by Stripe's retention policy.\n\nIf this wasn't you, reply immediately.\n\nThanks for trying VIRL.`,
  };
}

// 18b. Referral reward — the give-a-month landed on the referrer's account.
export function referralRewarded({ name, unsubscribeToken }) {
  const headline = "You just earned a free month.";
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", someone" : "Someone"} you sent to VIRL just became a paying member — so your next month is on us. A credit for one month at your rate has been applied to your billing and will cover your next invoice automatically. Nothing to do.</p>
    <p style="margin:0 0 12px">There's no limit on gratitude, and a generous cap on months — share your link any time from the plan page.</p>
    <p style="margin:0">Thank you for building VIRL with us. Referrals from real members are the whole growth plan.</p>`;
  return {
    subject: "Your referral just paid for your month",
    html:    layout({ eyebrow: "Referral reward", accent: "coral", headline, body, primaryCta: { href: APP_URL + "/?tab=plan", label: "Open VIRL" }, unsubscribeToken }),
    text:    `${headline}\n\nSomeone you referred became a paying VIRL member. A one-month credit now sits on your billing and covers your next invoice automatically.\n\n${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}

// 18. Referral milestone — mirrors the in-app modal at 3/7/15 plans.
export function referralMilestone({ name, milestone, unsubscribeToken }) {
  const headline = milestone === 3   ? "You're three plans in."
                 : milestone === 7   ? "Seven plans deep."
                 : milestone === 15  ? "Fifteen plans. Real momentum."
                 :                     `${milestone} plans generated.`;
  const body = `
    <p style="margin:0 0 12px">${name ? name + ", you" : "You"}'ve generated ${milestone} VIRL plans now. The data shows that creators who hit ${milestone} plans are the ones VIRL gets sharpest for — your vault, your logged results, and your week-over-week strategy are starting to compound.</p>
    <p style="margin:0 0 12px">If a friend of yours is building too, send them along — a referral from someone like you carries more weight than any ad.</p>
    <p style="margin:0">Forward this email, or send them straight to ${APP_URL}.</p>`;
  return {
    subject: `${milestone} plans in — keep going`,
    html:    layout({ eyebrow: "Milestone", accent: "coral", headline, body, primaryCta: { href: APP_URL, label: "Open VIRL" }, unsubscribeToken }),
    text:    `${headline}\n\nYou've generated ${milestone} VIRL plans. Your vault + logged results are starting to compound.\n\nIf a friend's building too: ${APP_URL}${unsubscribeFooterText(unsubscribeToken)}`,
  };
}



// ── [PR2] Strategist touches ────────────────────────────────────────────────
// All three are transactional (marketing:false): they are the product doing
// what the creator opted into, timed to their content slot. VIRL voice.
// Card fields are AI-generated and esc()'d. `link` deep-links to the card.

function captionBlock(card) {
  const cap = card && (card.caption || (Array.isArray(card.posts) && card.posts[0]) || card.body || "");
  if (!cap) return "";
  return `<div style="margin:14px 0 6px;padding:14px 16px;border-left:3px solid ${COLOR.blue};background:${COLOR.bg};border-radius:10px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.7;color:${COLOR.ink};white-space:pre-wrap">${esc(String(cap).slice(0, 900))}</div>`;
}
function captionText(card) {
  const cap = card && (card.caption || (Array.isArray(card.posts) && card.posts[0]) || card.body || "");
  return cap ? "\n\n" + String(cap).slice(0, 900) : "";
}

// 27. The plan is ready: sent the evening before the slot, after autogen.
export function strategistPlanReady({ name, weekNote, card, link }) {
  const headline = "Your week's planned. Here's my note.";
  const body = `
    <p style="margin:0 0 14px">${esc(weekNote || "I've planned your week around your strategy.")}</p>
    ${card ? `<p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${COLOR.navy}">${esc([card.platform, card.day].filter(Boolean).join(" · "))}</p>
    <p style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;color:${COLOR.ink}">${esc(card.title || "")}</p>${captionBlock(card)}` : ""}
    <p style="margin:14px 0 0">${name ? name + ", it's" : "It's"} all in the app, in your words. Your slot is tomorrow.</p>`;
  return {
    subject: "Your week's planned",
    html:    layout({ eyebrow: "Your week", headline, body, primaryCta: { href: link || (APP_URL + "/?tab=plan"), label: "See the plan" } }),
    text:    `${headline}\n\n${weekNote || ""}${card ? "\n\n" + [card.platform, card.day].filter(Boolean).join(" · ") + "\n" + (card.title || "") + captionText(card) : ""}\n\n${link || (APP_URL + "/?tab=plan")}`,
  };
}

// 27b. [PR3] The monthly review is written: the opening paragraph inline,
// the proposals counted, one link.
export function strategistReviewReady({ name, opening, proposals, link }) {
  const headline = "Your month, reviewed.";
  const n = Number(proposals) || 0;
  const body = `
    <p style="margin:0 0 14px">${esc(opening || "I've read your month back from your own posts.")}</p>
    <p style="margin:0">${n ? (n === 1 ? "One change to decide on" : n + " changes to decide on") + ". Each shows what moves before anything changes, and you can undo it after." : "No changes proposed this month; the read is in the app."}</p>`;
  return {
    subject: "Your month, reviewed",
    html:    layout({ eyebrow: "Monthly review", headline, body, primaryCta: { href: link || (APP_URL + "/?tab=strategy"), label: n ? "See the review" : "Read it" } }),
    text:    `${headline}\n\n${opening || ""}\n\n${n ? n + " change(s) to decide on." : "No changes proposed this month."}\n\n${link || (APP_URL + "/?tab=strategy")}`,
  };
}

// 28. At the slot: one reminder, the first post's caption inline.
export function slotReminder({ name, card, link }) {
  const headline = "It's your content slot.";
  const body = `
    <p style="margin:0 0 10px">${name ? name + ", this" : "This"} is the one. Caption's below; tap Posted in the app when it's up.</p>
    ${card ? `<p style="margin:0 0 4px;font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${COLOR.navy}">${esc([card.platform, card.postTime].filter(Boolean).join(" · "))}</p>
    <p style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;color:${COLOR.ink}">${esc(card.title || "")}</p>${captionBlock(card)}` : ""}`;
  return {
    subject: "It's your content slot",
    html:    layout({ eyebrow: "Now", accent: "coral", headline, body, primaryCta: { href: link || (APP_URL + "/?tab=plan"), label: "Open this post" } }),
    text:    `${headline}\n\n${card ? (card.title || "") + captionText(card) : ""}\n\n${link || (APP_URL + "/?tab=plan")}`,
  };
}

// 29. Days one and three after onboarding: "Did you post it? Tap when you do."
export function didYouPost({ name, card, link, dayNumber }) {
  const headline = "Did you post it? Tap when you do.";
  const body = `
    <p style="margin:0 0 10px">${dayNumber === 3 ? "Second one." : "The first one's the hardest."} ${name ? name + ", here" : "Here"}'s the post, caption and all. When it's up, mark it in the app so I can plan from what you actually did.</p>
    ${card ? `<p style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;color:${COLOR.ink}">${esc(card.hook || card.title || "")}</p>${captionBlock(card)}` : ""}`;
  return {
    subject: dayNumber === 3 ? "Post two. Did you post it?" : "Did you post it?",
    html:    layout({ eyebrow: "Your first post", accent: "coral", headline, body, primaryCta: { href: link || (APP_URL + "/?tab=plan"), label: "Mark it posted" } }),
    text:    `${headline}\n\n${card ? (card.hook || card.title || "") + captionText(card) : ""}\n\n${link || (APP_URL + "/?tab=plan")}`,
  };
}

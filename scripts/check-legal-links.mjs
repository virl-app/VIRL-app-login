// Legal links in the app must point at the self-hosted policies on govirl.ai,
// and the version stamped on new signups must be a real effective date.
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const problems = [];

const emails = readFileSync(new URL("../api/_lib/email-templates.js", import.meta.url), "utf8");
if (emails.includes("termly.io/policy-viewer")) {
  problems.push("api/_lib/email-templates.js still links to a Termly-hosted policy; use https://www.govirl.ai/privacy.");
}
if (html.includes("termly.io/policy-viewer")) {
  problems.push("index.html still links to a Termly-hosted policy; use https://www.govirl.ai/terms, /privacy or /cookies.");
}
for (const path of ["terms", "privacy", "cookies"]) {
  if (!html.includes(`https://www.govirl.ai/${path}"`)) problems.push(`index.html has no link to https://www.govirl.ai/${path}.`);
}
if (!html.includes("termly-display-preferences")) {
  problems.push("The Consent Preferences link (class termly-display-preferences) is missing.");
}
const m = html.match(/const TOS_VERSION = "([^"]*)";/);
if (!m) problems.push("TOS_VERSION is not defined in index.html.");
else if (!/^\d{4}-\d{2}-\d{2}$/.test(m[1]) || Number.isNaN(Date.parse(m[1]))) {
  problems.push(`TOS_VERSION is "${m[1]}"; set it to the policies' effective date (YYYY-MM-DD) before merging.`);
}

if (problems.length) {
  for (const p of problems) console.error("check:legal — " + p);
  process.exit(1);
}
console.log("check:legal — ok (TOS_VERSION " + m[1] + ")");

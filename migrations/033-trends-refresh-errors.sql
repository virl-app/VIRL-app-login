-- ─────────────────────────────────────────────────────────────────────────────
-- [JSON-RETRY] public.trends_refresh_errors — the last thing trends-refresh
-- actually saw go wrong.
--
-- The daily staleness email (api/cron/trend-health.js) runs in a different
-- invocation from the Saturday research cron, so until now it could only
-- guess: "Most likely causes: the Perplexity key expired, the cron stopped
-- firing, or trends-refresh is erroring before it writes". The cron knew
-- which — it just had nowhere to put it but a log line.
--
-- trends-refresh writes one row per (platform, segment) job that still fails
-- after its retries; trend-health reads the newest one and quotes it in the
-- alert. An EMPTY table while research is stale is itself a diagnosis: the
-- cron never ran (schedule, deploy, auth), because every failure inside it
-- writes here.
--
--   segment     NULL = global row, same convention as public.trends
--   stage       'research' (Perplexity / JSON) or 'insert' (Supabase write)
--   error       one-line message, what the alert quotes
--   raw_excerpt first part of the unparseable response, when there was one
--
-- Service-role only: RLS on, no policies. Run in Supabase SQL Editor.
-- Idempotent.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.trends_refresh_errors (
  id          bigserial PRIMARY KEY,
  platform    text NOT NULL,
  segment     text,
  stage       text NOT NULL,
  error       text NOT NULL,
  raw_excerpt text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS trends_refresh_errors_created_idx
  ON public.trends_refresh_errors (created_at DESC);

ALTER TABLE public.trends_refresh_errors ENABLE ROW LEVEL SECURITY;

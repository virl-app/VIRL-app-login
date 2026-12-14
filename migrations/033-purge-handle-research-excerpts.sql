-- 033-purge-handle-research-excerpts.sql
--
-- [NO-PERPLEXITY-USER-DATA] DO NOT RUN until Lauren approves. Permanent.
--
-- Handle research moved from Perplexity to Claude with web search, and raw
-- public-post excerpts are no longer stored (the privacy policy says VIRL
-- does not keep users' social post content). This deletes every cached
-- research row written under the old setup:
--   - post_excerpts held verbatim captions for up to 30 days
--   - research_text was written by Perplexity
-- Each user's research re-runs on Claude at their next session (the
-- PROMPT_VERSION bump to v8 would force that anyway). Captions a creator
-- already chose to keep live in profiles.voice_samples and are untouched.
--
-- As of 2026-12-13: 10 rows, 2 with excerpts.

begin;
delete from public.creator_handle_research;
commit;

-- Verify:
--   select count(*) from public.creator_handle_research;   -- expect 0

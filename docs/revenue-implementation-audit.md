# Revenue implementation audit — 2026-09-15

## Before implementation

- Inventoried the root workspace, nested dashboard and website repositories, Python gateway modules/tests, launchers, configuration examples, SQL migration, archives and discovery scaffold.
- React 19 + TypeScript + Vite dashboard, independent Python standard-library gateway, optional Supabase auth/snapshot backup, private Vite/Netlify OpenAI adapter. Business modules already used localStorage repositories and React hooks; they were not relational SQL CRUD modules.
- Existing useful functionality: lead/client/project/proposal editing, proposal calculations and PDF print, task lists, research/knowledge libraries, global search, AI routing/evidence, compliance library, capture, health and API usage.
- Gaps: research had no prospect link; no scorecard or outreach workspace; lead conversion was non-atomic and duplicated clients; proposal updates could partially commit and conversion did not create a client; repeating timeline events were incorrectly suppressed; CSV silently discarded invalid rows; metadata could be lost by edit forms; revenue mixed sample/open/closed data and lacked MRR; deep links did not initialize record selection.
- No Gmail or operational standalone outreach module was found; outreach templates existed in docs. Supabase business_records was reserved, not active synchronization.
- Baseline: 18 Vitest tests, 3 Node API tests, 116 Python tests, build and lint passed. There was pre-existing uncommitted user work, including dashboard/gateway/compliance changes; it was preserved.

## Prioritized plan applied

1. Extend existing records safely; centralize validation and transactions.
2. Add stages, explained scoring, duplicate review, activity history.
3. Link next actions to existing tasks; connect research and outreach.
4. Synchronize proposals, clients and projects with retry-safe conversion.
5. Add revenue definitions and actionable owner queues; improve filtering/import/export.
6. Exercise critical workflows and failure recovery, verify the running UI, document persistence and limits.

## Architecture decisions

Preserve existing modules and V1 storage keys. Add an explicit transaction boundary instead of moving user records to an unconfigured database. Keep the prospect as the history anchor after conversion. Retain the gateway's evidence-aware retrieval and authentication; save model output for human review. Prevent customer-facing sends. Retain unrelated/legacy modules until their independent ownership and launch dependencies are known.

See README section **INSIGHT OS REVENUE WORKFLOW** for the implemented schema, routes, scoring, revenue definitions and operating instructions.

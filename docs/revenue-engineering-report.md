# Insight OS — engineering report

> Superseded by the September 15, 2026 second-pass report in `second-pass-engineering-report.md`. This file is retained as the first-pass implementation record.

## Result

Implemented a connected Prospect → Outreach → Client workflow in the existing `C:\Users\steve\Insight OS\insight-dashboard` application. The canonical dashboard at `http://localhost:5173/dashboard` and Python gateway on port 8787 were started and verified. Changes are local and uncommitted; no deployment or customer-facing message was sent.

## What the audit found

The existing React/TypeScript/Vite application already contained useful lead, client, project, proposal, task, research, knowledge, search and AI modules. Business records were browser-local JSON, with optional Supabase snapshot backups; the SQL `business_records` table was not active synchronization. The separate Python gateway provided routed AI, source evidence, capture, compliance, diagnostics and usage tracking.

The important gaps were disconnected research, missing scoring/outreach history, duplicate-prone non-atomic conversion, partial proposal outcome updates, suppressed repeating activity events, permissive CSV imports, and incomplete revenue/follow-up visibility. Existing uncommitted changes and separate website/archive/scaffold projects were preserved.

## Architecture and features implemented

- Extended the existing repositories and V1 keys; added a journaled transaction boundary for related writes, rollback, interrupted-write recovery and UI refresh after commits.
- Added prospect workspace sections for opportunity details, explained scoring, research, outreach, tasks/proposals and chronological history.
- Preserved existing stages, added Qualified/Replied, and labeled Discovery as Meeting/Discovery and Inactive as Nurture. Changes receive timestamps and next-action suggestions.
- Added normalized duplicate checks for company/domain/email/phone, explicit review of strong matches, and a duplicate-review queue. Archive preserves prospect history.
- Added twelve evidence-backed score components, total score and explained manual adjustment.
- Connected gateway research, manually classified findings, existing research records and saved Assistant answers to prospects. Model claims remain subject to review; sourced facts are distinguished from inference and unverified material.
- Added outreach drafts, manually recorded contact dates, responses, reply handling and history. No automatic sending.
- Connected follow-up dates to one managed task per prospect; completion/rescheduling works from the existing Tasks module. Added tomorrow/three-day/week/nurture actions, meetings and linked task navigation.
- Connected proposal estimates, probability, expected close date and outcomes, including proposals made from prospect-linked projects. Accepted proposals and won opportunities create/reuse clients and onboarding projects atomically. Repeat conversion is idempotent; existing-client collisions require review.
- Added pipeline/weighted/recurring/won/lost revenue and acquired-client totals, with seed examples excluded. MRR includes won opportunities linked to active clients; figures represent sales commitments, not cash collected.
- Added actionable dashboard queues, top prospects, score/value/MRR sorting and filters, strict atomic CSV import, spreadsheet-safe CSV export and full JSON workspace backup/restore.
- Proposal preview now uses a byte-identical approved light logo with native aspect ratio. Original brand files were not modified.

## Schema changes

No SQL DDL change, table drop, data relocation or storage-key replacement. Added optional prospect revenue/history/score/outreach fields; contact role/social URLs; probability/meeting/close/service/loss fields; research prospect IDs/classified findings; proposal probability/close date; and task `managedLeadId`. Existing IDs and records remain compatible. Old incomplete history is not fabricated.

## Significant files

- `src/modules/leads/lead.repository.ts`, `lead.rules.ts`, `lead.lifecycle.ts`, `lead.outreach.ts`, `lead.types.ts`, `lead.csv.ts`
- `src/modules/leads/LeadWorkspace.tsx`, `RevenueDashboard.tsx`, `LeadView.tsx`, lead forms/cards and `revenue.workflow.test.ts`
- Existing task, research, proposal, client and project repositories/hooks; proposal prefill/form/preview; Assistant save-to-prospect controls
- `src/shared/workspaceStorage.ts`, `workspaceSnapshot.ts`, `useCalendar.ts`, `components/WorkspaceBackup.tsx`, activity and cloud adapters
- `src/app/App.tsx`, small layout additions in `src/App.css`, approved logo copies
- `README.md` — includes **INSIGHT OS REVENUE WORKFLOW**; `docs/revenue-implementation-audit.md`

## Verification

| Check | Result |
|---|---|
| Vitest | 43 tests passed (25 added business-critical tests) |
| Node API-adapter tests | 3 passed |
| Python gateway suite | 116 passed |
| TypeScript + Vite production build | Passed |
| Lint | Passed, no warnings |
| Git whitespace check | Passed |
| Approved asset hashes | Exact matches to authoritative source files |
| Browser workflow | Created prospect, qualified/scored it, saved research, recorded a simulated reply/follow-up, added a task, created a proposal, accepted it, verified client/project conversion and retained timeline |
| Browser revenue example | $2,400 won implementation, $300 contracted MRR, one acquired client |
| Browser console during workflow | No errors observed |
| Proposal preview | Visually inspected; approved logo and pricing rendered |

Browser mutations used an isolated test origin on port 5174. The normal port 5173 workspace was inspected without adding test records.

## Remaining failures and limits

- No remaining failing automated tests, build errors or lint findings.
- Vite reports an advisory that the main JavaScript bundle is about 540 kB, above its 500 kB threshold.
- The complete desktop shortcut/launcher return path was not verified in the Codex sandbox: its nested background launch remained pending. Those attempts were stopped; explicit Vite and Python startup succeeded, and the canonical UI/gateway were verified. Launcher files were left unchanged.
- Live paid research, external provider responses, actual email delivery and Supabase cloud operations were not exercised against external accounts. Research persistence and integration code are implemented; manual research and the business workflow were exercised.
- Storage remains browser/profile/origin-specific with finite quota. Use full JSON backups and avoid simultaneous multi-tab/device edits. Cloud backup is explicit, not continuous synchronization. Follow-up queues refresh while the app is open; no closed-app notifications were added.
- One prospect represents one opportunity. This is sales visibility, not accounting, invoicing, collected-revenue reporting or subscription billing. Older unrecorded events cannot be recovered.

## External configuration and next priorities

Existing Ollama/Qwen and gateway provider settings are needed for live AI; Supabase URL/public anon key plus the existing SQL migration are needed for cloud authentication/backups. No new secrets or account setup are required for the local sales workflow. No Gmail integration was found.

Recommended next priorities: (1) verify the desktop shortcut and a full backup/restore in the owner's normal browser profile, (2) exercise configured live research and cloud backup, (3) plan durable record-level database synchronization and concurrency protection before multi-device usage, (4) split large routes for smaller initial bundles, and (5) add an explicitly approved email integration only if needed.

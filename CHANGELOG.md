# Changelog

## 2026-09-15 — Persistent Prospect Finder daily review

- Added persistent Finder review sessions and per-prospect review states in the existing journaled local workspace.
- Added Today counts, Pending-first review, recent date-grouped runs, reopen/resume, and automatic completion.
- Added normalized identity-set duplicate-session detection with explicit reopen or create-new choices.
- Refreshes duplicate evidence for pending records on reopen while preserving original evidence and prior actions.
- Links successful imports to their lead inside the existing lead/research/activity/follow-up transaction.
- Added the Finder review section to workspace backup/restore with backward-compatible V2 restore handling.

## 2026-09-11

- Kept the original Dashboard, Leads, Clients, Projects, Proposals, Tasks, Knowledge, Research, and Activity workflow as the frontend baseline.
- Replaced the embedded standalone gateway chat with one routed AI Assistant conversation inside the dashboard.
- Added automatic worker routing, manual worker override, worker confidence, provider/model visibility, source links, persistent local conversation history, and targeted workspace context.
- Added System & API Usage with compact health indicators, structured local request telemetry, token totals, fallback explanations, local cost estimates, optional user budget, and optional official organization-cost reporting.
- Integrated local Whisper upload and microphone capture into the dashboard.
- Added Activity and conversation results to Global Search and fixed Task/Research results being mislabeled as Projects.
- Added the requested quick actions for conversations, leads, tasks, Capture, Web Search, service restart, and the project folder.
- Fixed Knowledge Library filter overflow and applied shrink-safe responsive layout rules across forms, filters, cards, tables, and two-column editors.
- Updated the PWA description and canonical Windows launch documentation.

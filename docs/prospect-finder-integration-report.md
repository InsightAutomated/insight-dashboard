# Prospect Finder → Insight OS integration
Date: September 15, 2026

## Result

Implemented and browser-verified a report handoff from the existing ChatGPT **Insight Prospect Finder** task into Insight OS.

Use **Leads → Review Prospect Finder results → paste the complete report → Review results → Save to Insight OS**. Each saved result offers **Open Prospect**. Company details do not require re-entry.

The save action lives in Insight OS. The existing ChatGPT task remains the Finder; this change does not inject a native button into ChatGPT or automatically fetch future runs.

## Architecture found and integration chosen

- Finder runs as the ChatGPT task titled **Insight Prospect Finder**. Its inspected reports contain numbered company headings, descriptive research, automation ideas, estimated price ranges, outreach angles, explicit source links, and some ChatGPT entity/citation markup.
- Those results persist in the ChatGPT conversation. No local Finder result store, Finder gateway endpoint, or app-specific save/export action was found in the dashboard or Python gateway.
- The separate `Projects/Discovery-Agent` files are empty scaffolding.
- The minimum working boundary is a local report adapter and typed import service in the existing Leads module. It makes no network or model call.
- The save service calls `leadRepository.create/update`, `duplicateMatches`, `scoreProspect`, `researchRepository.create`, and `activityRepository.append` inside the existing `workspaceTransaction`. Managed tasks are created by the existing lead lifecycle.

## Files changed

All paths below are relative to `C:\Users\steve\Insight OS\insight-dashboard`.

| File | Purpose |
|---|---|
| `src/modules/leads/finder/finder.contract.ts` | Raw V1 report/result types, normalized candidate, confirmed record type, validation and existing-report parser |
| `src/modules/leads/finder/finder.service.ts` | Transactional save, canonical duplicate review and additive attachment |
| `src/modules/leads/finder/FinderImport.tsx` | Report review, per-result save/outcomes and Open Prospect |
| `src/modules/leads/finder/finder.test.ts` | 18 integration and parsing tests |
| `src/modules/leads/LeadView.tsx` | Review panel, immediate refresh and closure of older edit forms |
| `src/modules/leads/LeadWorkspace.tsx` | Visible source label |
| `src/modules/leads/components/LeadCard.tsx` | Display the existing provenance source label |
| `src/modules/research/research.repository.ts` | Optional preservation of the existing prospect research summary |
| `README.md` | Usage, data semantics and limits |
| `docs/prospect-finder-integration-report.md` | This report |

## Contract and validation

The typed JSON envelope is `{ format: "insight-prospect-finder", version: 1, results: [...] }`. A result requires `id` and `companyName`; supported optional fields cover identity/contact/location/social URLs, summaries, pain points, automation ideas, service/outreach recommendations, discovery date, sources and classified findings.

The flow distinguishes untrusted raw output, a validated normalized import candidate, and a confirmed repository-created prospect. Unknown fields, duplicate result IDs, malformed JSON, invalid contact/date fields, unsafe or credential-bearing URLs, common secret patterns and oversized content are rejected before writes. Reports are capped at 250,000 characters and 50 results, with additional per-field and evidence limits. React renders report content as text.

No business storage keys, SQL schema, approved assets or V2 workspace backup format changed.

## Duplicate behavior

The existing domain/company/email/phone rules are used unchanged and rerun at save time.

- **Strong match:** no new record; show matches and offer to open or attach research. This panel provides no strong-match bypass.
- **Weak match:** show the possible duplicate; creation requires explicit review as a separate prospect.
- **Attachment:** validate the chosen existing match again. Identical repeated attachment returns **Already saved**.
- Each result saves independently in one transaction. Bulk commit was omitted; one failed result cannot leave partial lead/task/research/activity data.

## Research and score behavior

Every save adds a linked note to the existing Research library. Plain report narrative remains unverified. Automation ideas and outreach/service recommendations remain inference; model recommendations are labelled. Structured facts require a source URL. Explicit source links are retained; the adapter does not invent URLs for opaque ChatGPT citation IDs.

Existing identity, stage, schedule, assessed score and curated research summary are preserved. Attachment adds a separate note and only fills empty contact fields. Existing findings are not overwritten.

The existing twelve-factor scoring function runs after normalization and during repository validation. Report prose does not contain reviewed component assessments, so new prospects receive a complete 0/100 breakdown with unknown/default components and an explanation. Owners can assess them in the existing Score tab. Finder's “qualified” label and estimated price ranges do not become qualification or revenue.

New records enter New or Researching and receive a managed task due today to review research and qualify. Existing prospects retain their next action. No outreach message is sent or scheduled.

## Dashboard updates

The normal workspace commit event refreshes mounted modules; the Leads panel also refreshes directly after save. Older prospect/edit forms close after an import so reopening uses current data. The existing dashboard, queues, Top prospects, search/source filtering, score/value sorting, activity and history all read the same records.

## Verification

- **18 new tests passed:** new save; strong and weak matches; canonical phone/email rules; evidence retention; existing scoring; missing optionals; malformed/unsafe input; immediate commit notification and filters; preservation of curated data; source/history and repeat attachment; injected failures at every persisted boundary; stale merge target; unchanged V2 backup round-trip; real report shape/entity parsing; malformed reports/duplicate IDs; typed JSON; same-name businesses at different domains.
- **Full dashboard test command passed:** 69 Vitest tests plus 3 private API-adapter tests.
- **Production build and lint passed.** Initial entry: 421.19 kB (115.37 kB gzip), below the existing warning threshold.
- **Browser:** pasted an isolated report in the existing Finder format, reviewed two result cards and saved one. The lead appeared immediately with Prospect Finder source, a full score breakdown, linked research, inference labels, source URL and import history.
- **Dashboard:** one active opportunity, one follow-up today, one due task, a Top prospects entry and Finder activity appeared without restart.
- **Duplicates:** the second same-name result required weak-match review; repeating the first result produced a strong match and no creation override. Reattaching identical research returned Already saved.
- **Additive update:** revised research added a second note while preserving the original note and owner-edited next action. Source filtering and value sorting worked.
- **Cleanup:** all isolated test prospects/research/tasks/activity were removed through the existing workspace restore. The final browser showed no test prospect/research and no console errors or warnings. The owner's Chrome workspace was not used for test mutations.

## Limits and next step

This is a copy-once report handoff, not automatic synchronization with ChatGPT. Markdown parsing targets the inspected numbered-report format; materially different layouts need the typed V1 envelope. Results are held only in the review screen until saved.

When no explicit website is supplied, the first non-social source URL is presented as the candidate website for review. Check it before saving, especially for reports citing directories or news sites. Missing discovery time uses capture time. Unknown contact details, component scores, qualification and deal values are not fabricated.

Recommended next step: try one real Finder report using the new review panel, confirm each candidate's identity/source links, and assess its score before outreach. If future Finder reports can include the documented typed V1 envelope, the handoff will preserve structured fields and evidence classifications more precisely.


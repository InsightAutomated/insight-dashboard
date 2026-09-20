# Insight OS

Insight OS is Insight Automated’s people-first business command center. It keeps prospects, follow-ups, clients, projects, proposals, tasks, knowledge, and research in one focused workspace.

## Cloud-authoritative workspace

Production requires authenticated Supabase configuration and an approved owner. The nine business sections commit as one revisioned workspace document with protected history, compare-and-swap conflict checks, idempotent operation receipts, and owner-scoped acknowledged browser caches. See [Cloud-authoritative workspace operations](docs/cloud-authoritative-workspace.md) for the exact first migration, second-device verification, and rollback procedures.

## Canonical local launch

Double-click **Insight OS** on the Windows Desktop. The shortcut runs `C:\Users\steve\Insight OS\Launch Insight OS.ps1`, starts or reuses the required local services, waits for their health checks, and opens:

`http://localhost:5173/dashboard`

The launcher starts the dashboard on port 5173 and the Python gateway on port 8787. The gateway starts Ollama when it is installed but not running. Whisper uses the gateway's private `.capture-env` and local model files. The gateway's old page at port 8787 is an internal diagnostic surface; normal work stays in the dashboard.

Requirements: Node.js 20 or newer, Python 3.10 or newer, the existing dashboard dependencies, and Ollama/Qwen for local AI.

For development without the unified launcher:

```bash
npm install
npm run dev
```

The local AI Assistant uses the same-origin `/api/insight` bridge to the loopback gateway. The gateway routes one persistent conversation across the existing specialist workers. See the live System page for the current worker inventory. Qwen is the default. OpenAI is used for live web discovery or when a local response needs a fallback. Relevant workspace summaries are selected by topic; the full local database is never attached to every request.

For explicit development-only use, set `VITE_INSIGHT_LOCAL_ONLY=true`; production ignores this escape hatch and fails closed without valid Supabase configuration. Existing legacy V1 browser keys remain unchanged for recovery and one-time migration. Downloaded workspace backups use the versioned `insight-os-workspace` V2 envelope and include all nine business-data sections.

## Verify

```bash
npm run test
npm run lint
npm run build
```

## Deploy to Netlify

1. Import `https://github.com/InsightAutomated/insight-dashboard` into Netlify.
2. Netlify reads `netlify.toml`: build command `npm run build`, publish directory `dist`.
3. Create a Supabase project and apply both migrations in `supabase/migrations` in timestamp order.
4. Add the primary Auth user UUID to `approved_workspace_owners` and disable public self-signup unless a separate approval workflow is introduced.
5. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the production build. Hosted builds fail closed without them.
6. Configure server-only `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `OPENAI_API_KEY`, and optional `OPENAI_MODEL` for the Netlify function. The deployed endpoint requires both a valid session and approved-owner status.
7. Deploy. API redirects precede the SPA fallback; hosted `/api/insight/*` returns explicit JSON unavailability and never exposes the Windows gateway.

Do not commit a real `.env` file. Netlify builds should use Node 20 or newer.

## Supabase authority

Copy `.env.example` to `.env.local` and provide:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

Insight OS requires Supabase email/password authentication in shared/production mode. It fetches the authoritative workspace before mounting business views. A validated replacement restore downloads a local safety copy and then commits through the current expected revision; it never resets the revision or bypasses protected history.

The Phase-1 migration adds `workspace_heads`, `workspace_versions`, and `workspace_mutation_receipts`. Row-level security and security-definer RPCs derive ownership from `auth.uid()`; browser-supplied owner claims are not trusted. The old `workspace_snapshots` row remains readable/writable only as a non-authoritative recovery copy.

## AI health, usage, and costs

**System & API Usage** shows Gateway, Router, Ollama, Qwen, OpenAI/API, Whisper/Capture, and Supabase status. It also reads the gateway's local request ledger for local and paid call counts, tokens, fallback reasons, and locally estimated costs.

Estimated cost is calculated from response token counts only when a known model rate exists. It can exclude separately priced tools. Set `INSIGHT_MONTHLY_API_BUDGET` in `insight-gateway\.env` for a personal planning cap. This is never presented as an account balance. Official organization costs are available only when a separate `OPENAI_ADMIN_KEY` is configured; the ordinary API key is not treated as an admin credential.

Request logs contain timestamps, routing metadata, token counts, estimates, reasons, and success state. They do not store prompts, record context, or API keys.

## Capture and search

Capture is integrated in the dashboard and uses local Whisper. Temporary uploads are removed after processing. Global Search covers business records, Activity, and saved routed conversation messages. Live Web Search remains an explicit AI action and uses grounded evidence retrieval.

## Restart and stale-process troubleshooting

Use **Restart gateway services** in System & API Usage or relaunch from the desktop shortcut. Both launchers require the expected service name, semantic version, build identity, project path, and capability set. An incompatible listener is replaced only after its PID and command line prove it belongs to this Insight OS checkout; unrelated listeners fail closed. Launcher logs are in `insight-gateway\logs`; dashboard logs are in `insight-dashboard\.tmp`.

To recreate the canonical shortcut without deleting other shortcuts, run `insight-gateway\Create Desktop Shortcut.cmd`.

## Private deployed AI gateway

- The deployed browser sends assistant messages to the same-origin `/api/openai` endpoint. The local gateway is available through the Windows launch experience.
- The OpenAI key stays in the local development server or Netlify function environment.
- Deployed requests must include a valid Supabase access token; the gateway verifies it before calling OpenAI.
- Requests use the Responses API with `store: false`, and workspace records are not attached automatically.
- Keep `.env` local. Never use a variable beginning with `VITE_` for a secret.

## Data maintenance

- Download a full JSON workspace backup regularly from the Dashboard. A current-format restore validates every section and relationship, takes a local safety copy, then atomically replaces all Insight OS business-data sections.
- Export leads from the Leads page as CSV when a tabular prospect extract is useful; CSV is not a complete backup.
- Use **Update legacy recovery copy** only when an extra non-authoritative cloud recovery copy is wanted; normal business saves already commit to cloud authority.
- Before clearing browser data, verify a recent full JSON or cloud backup exists and can be opened.
- Do not change the existing `insight-os.*.v1` keys without adding a migration.
- The starter lead/knowledge/project records are clearly marked examples.

## INSIGHT OS REVENUE WORKFLOW

1. **Discover:** create or CSV-import a prospect in Leads. Enter company, contact, source, location, industry, and a next action. Domain and combined identity matches require review before saving. Name-only or single-contact matches remain flagged for review; records are never merged or deleted automatically.
2. **Qualify:** open **Prospect workspace**. Record pain points, service interest, implementation value, monthly recurring value, probability, and expected close date. Use **Score** to award evidence-backed points across twelve visible factors, with an explained manual adjustment.
3. **Research:** use **Research company and save findings**, enter structured findings manually, or attach an existing research record. AI output is saved for review; each structured finding is a fact with a source, an inference, or unverified. The Assistant can also save an answer and its sources to a selected prospect.
4. **Contact:** prepare a message in **Outreach** and review it. Send using your chosen external channel, then record the actual contact date and response. Saving in Insight OS never sends email or a direct message. Replies have a visible handled/unhandled state.
5. **Follow up:** set a date or choose tomorrow, three days, or next week. The existing Tasks module receives one managed follow-up task per prospect. Changing that task updates the prospect; completing it clears the date and flags the need to choose the next action. Nurture schedules a review thirty days out.
6. **Propose:** start a proposal from the prospect or its project. Contact details, estimates, and internal research notes prefill the existing proposal editor. Set pricing, probability, close date, status, and loss reason. Sent/accepted/declined proposals update the linked opportunity. A follow-up message does not regress an advanced sales stage.
7. **Win:** marking the opportunity won or accepting its proposal creates or reuses a linked client and onboarding project in one transaction. Research, outreach, proposals, tasks, and chronology remain attached to the original prospect and are accessible from the client. An existing-client collision requires explicit linking; repeat conversion does not duplicate clients or projects.
8. **Operate:** the Dashboard puts follow-up queues, unanswered replies, meetings, cold opportunities, missing actions, and top-scored prospects first. It shows implementation and monthly forecasts, won/lost value, contracted MRR, and customers acquired. Complete today's tasks and review open proposals using the existing modules.
9. **Back up:** download a full JSON workspace backup from the Dashboard. CSV covers prospect fields, but JSON preserves the complete relational history. The legacy cloud snapshot remains an optional recovery copy, not the authority.

### Prospect Finder reports

The existing **Insight Prospect Finder** runs as a ChatGPT task and produces researched reports. It has no local Finder endpoint and Insight OS does not run it automatically. In **Leads → Review Prospect Finder results**, paste complete Finder V1 JSON, historical Finder JSON, or a complete numbered historical report, then choose **Review results**. Validation creates a persistent review session; it does not import leads. Use **Import new lead**, **Skip**, or **Flag duplicate** on each record. The Today summary, pending-first review, and recent runs remain available after navigation or reload, and a session completes automatically when no pending prospects remain.

Finder V1 remains strict: unsupported V1 fields are rejected rather than interpreted as legacy aliases. Clearly historical JSON is normalized to the V1 allowlist first; raw legacy data is never saved. Missing IDs use a deterministic company/domain/location hash. Legacy estimated value remains review context only. Review sessions store the normalized prospect and compact duplicate evidence, not the pasted raw report. Reopening an incomplete session refreshes duplicate evidence for pending items against current leads while preserving each item's initial evidence and every prior user action.

Imports call the existing lead, research, activity, scoring, managed-task, and Finder-review repositories inside one transaction. The review item records its action time and linked lead ID only after a successful import. A strong canonical duplicate opens a review choice to open the prospect or attach research; it cannot be bypassed here. A weak match can be explicitly reviewed as a separate business. Attaching preserves existing identity, stage, schedule, assessed score, and curated research summary, adds a separate research note, and fills only empty contact fields. Managed follow-up creation remains idempotent.

The queue uses the additive `insight-os.finder-reviews.v1` workspace section and is included in authoritative revisions and backups. Older V2 backups without that section remain restorable. Re-pasting the same normalized identity set shows **Open existing review** and **Create new review session** instead of silently duplicating history.

Ordinary report prose stays **unverified**, automation ideas/outreach recommendations stay **inference**, and source links are retained. Finder's “qualified” wording and estimated price ranges do not set pipeline qualification or revenue. The existing twelve-factor score is calculated with all unevaluated factors at zero; assess it in the normal Score tab. New records are New/Researching with a managed review task due today. Existing records keep their next action.

For structured reports, `finder/finder.contract.ts` defines the strict `insight-prospect-finder` V1 envelope and allowlisted fields. Sourced facts require a URL. Unknown fields, duplicate result IDs, unsafe URLs, credential-like data, malformed JSON, invalid contact fields, and oversized reports are rejected before writes. The hardened workspace backup stays V2 unchanged.

This is a user-controlled report handoff. It does not add a native button to ChatGPT, read future Finder runs automatically, or call a provider to reinterpret results. Copy the report once; company details are mapped without re-entry. Reports with a different structure need the typed V1 format. When the report lacks an explicit website, the first non-social source link is shown as the candidate website for review. Opaque ChatGPT citation IDs cannot be converted into URLs; only supplied links are retained. If discovery time is absent, capture time is used.

### Revenue definitions

- One prospect record represents one sales opportunity. Additional independent deals should use separate reviewed opportunities; this is not an accounting ledger.
- Active pipeline excludes seed examples, won/lost/nurture stages, archived and on-hold records.
- Pipeline implementation is the sum of opportunity implementation estimates. Proposal synchronization uses the subtotal after discount, excluding sales tax.
- Weighted implementation / expected implementation = sum of each opportunity's cents × probability, rounded per opportunity. Explicit 0% is respected.
- Expected monthly revenue is probability-weighted MRR. Pipeline monthly revenue is the unweighted sum.
- Current contracted MRR includes won opportunities linked to active clients. Won/lost values are sales outcomes, not collections or bank balances.
- Default probabilities: New 5%, Researching 10%, Qualified 20%, Ready for Outreach 25%, Contacted/Follow-up 30%, Replied 40%, Meeting/Discovery 50%, Proposal Sent 65%, Negotiation 80%; Won 100%, Lost/Nurture 0%.
- A cold opportunity is active, worth at least $1,000 implementation, and has no contact in fourteen calendar days (discovery date is used when there has been no contact).

### Scoring

Factors total 100 available points: operational inefficiency 10, manual administration 10, website friction 5, intake friction 10, automation gap 10, business size fit 5, ability to pay 10, decision-maker access 10, industry fit 10, urgency 5, referral/relationship 5, ROI opportunity 10. Unknowns receive zero; positive points require an evidence explanation. An adjustment from -100 to +100 requires an explanation; final scores clamp to 0–100. No AI-derived score is silently assigned.

### Persistence and compatibility

In production/shared mode, the authenticated Supabase workspace head is canonical. The nine existing V1 section documents remain the payload shape, so record IDs and business rules do not need a normalized-table rewrite. Legacy unscoped localStorage documents remain untouched for rollback and explicit one-time migration.

- `Lead.pipeline`: optional monthly cents, probability, expected close/meeting dates, recommended service, loss reason.
- `Lead.primaryContact`: optional role and social URLs.
- `Lead.revenue`: score components/total/explanation, timestamped stage/activity history, outreach history, research summary/date, pain points/opportunities, client/project links, reviewed duplicate IDs.
- `ResearchRecord`: optional prospect ID, origin, and categorized findings with evidence classifications/source URLs.
- `Proposal.workflow`: optional probability and expected close date.
- Task, client and project IDs/relationships are reused. Managed tasks retain their existing storage envelope and use optional `managedLeadId`; older internal note markers are recognized. Unknown contact names may remain blank without inventing a person.

`shared/workspaceStorage.ts` preserves the existing journaled transaction behavior in explicit local-development mode. In cloud mode, it stages related writes against an isolated copy of the acknowledged head; `workspaceCoordinator.ts` validates the complete candidate and commits it with `expectedRevision` plus a unique operation ID. Only the server acknowledgement is published to memory and the owner/workspace-scoped cache. There is no speculative import, offline replay, or automatic deletion of uncertain duplicates.

Current-format restore validates all nine sections and their relationships, previews counts, downloads a safety file, and commits the replacement as the next authoritative revision. A stale restore is rejected. Legacy partial files remain readable in explicit local-development mode; authoritative replacement always materializes and validates the full nine-section document.

Cross-device correctness comes from the PostgreSQL conditional update, not a browser lease. Same-origin tabs receive an acknowledgement notification, and foreground/resume performs an authority refresh. Whole-workspace conflicts are intentionally conservative in Phase 1.

### Architecture and routes

- `src/app/App.tsx`: existing path-based React navigation, dashboard, and cross-module entry actions. Business record deep links resolve on load and browser navigation.
- `/dashboard`, `/leads`, `/clients`, `/projects`, `/proposals`, `/tasks`, `/research`, `/knowledge`: existing business modules. `/leads/<id>` opens its workspace; `/leads?attention=overdue` and other queue names filter it.
- `/assistant`, `/fire-service`, `/gateway`, `/capture`: existing AI, compliance, diagnostics and capture functionality.
- `modules/leads/lead.repository.ts`, `lead.rules.ts`, `lead.lifecycle.ts`, `lead.outreach.ts`: validated persistence, deterministic business rules, conversion/task integration and outreach recording.
- `modules/proposals/proposal.repository.ts`: proposal writes and linked outcome/value synchronization in the same transaction.
- `modules/research/research.repository.ts`: source-aware findings and prospect linkage.
- `shared/workspaceSnapshot.ts`: allowlisted full workspace validation/export/restore; `shared/cloud/workspaceCoordinator.ts`: authoritative save boundary; `shared/workspaceStorage.ts`: staged mutation and acknowledged cache projection.
- Same-origin `/api/insight/*` is a loopback-only development proxy to Python on 8787. Hosted requests receive explicit JSON unavailability. No public gateway or CRM mutation API is introduced.
- `/api/openai` remains the private Vite/Netlify adapter. Existing authentication and server-side secrets are preserved.
- Python gateway retains Ollama/Qwen, routed workers, evidence ledger, OpenAI fallback/web retrieval, capture jobs, diagnostics and usage logging. No second task engine or follow-up worker is added. Calendar queues refresh each minute while open; they do not notify when the app is closed.

### Brand assets

Approved source files live at `../src/assets/brand/`. The package's `src/assets/brand/` contains byte-identical copies, not generated or modified artwork. Proposal print preview uses the approved light asset on its white surface with CSS width/max-width and `height:auto`. Existing working header branding is retained.

### Validation

```powershell
npm test                 # Vitest business workflows and Node API-adapter tests
npm run build            # TypeScript plus production build
npm run lint
cd ../insight-gateway
python -m unittest discover -s tests
```

`revenue.workflow.test.ts` exercises create/update, stage history, score evidence, duplicate normalization/review, atomic imports, strict Unicode CSV handling, legacy normalization, corrupt-store protection, interrupted-write recovery, active-tab leases, task and research links, proposal outcomes, injected conversion failures and retries, idempotent conversion, converted-record protection, revenue, local-calendar follow-ups, reply handling, and all-section backup restore. The existing suites cover search, diagnostics, API authentication, launcher identity, gateway routing, evidence and capture.

### Known limitations and external configuration

- Explicit local-development mode remains specific to a browser/profile and origin. Run the cloud-configured cutover build from the original `http://localhost:5173` profile for the first migration because a hosted domain, `127.0.0.1`, and another port cannot read that origin's legacy storage.
- Phase 1 is a single-approved-owner, whole-workspace authority. Unrelated edits may conflict; there is no field-level merge, offline mutation queue, realtime correctness dependency, or version-browser UI.
- Live public research requires the existing gateway/provider configuration. Requests from the prospect workspace time out after three minutes; manual research still works. No Gmail integration exists in the inspected application, so outreach is draft/review/manual-contact tracking only.
- Live paid AI research and the new migration were not exercised against external accounts during this implementation. No live workspace migration or external customer message was performed.
- Historical details that the previous version never recorded cannot be reconstructed. Legacy won leads can be reconnected with **Convert to client**, which reuses a client whose provenance already identifies the lead.
- CSV does not serialize complete histories; use JSON for full fidelity. Strong duplicate batches are rejected atomically; correct/review them before reimporting. Spreadsheet formulas are neutralized in CSV output.
- Financial figures are estimates and contracted sales values, not invoices, collections, churn accounting, or recognized revenue. Only one accepted proposal is allowed per linked prospect to avoid counting revisions twice.
- The initial production entry is about 407 kB uncompressed (about 111 kB gzip). Assistant, compliance, capture, system, research, and optional Supabase code load as separate chunks; Supabase is not preloaded in local-only mode.

### Retained legacy / separate systems

The root launcher and Python gateway are retained. `Repositories/InsightAutomatedWebsite` is an independent Next/vinext site with Drizzle, not the CRM database. `Archives/abandoned-vite-starter` is an archived app. `Projects/Discovery-Agent` is a separate scaffold. These were inventoried and intentionally left unchanged. Existing brand-like files outside the approved folder are not used by new branding. The superseded conversion logic and duplicate prospect dashboard counters were removed after their call sites were replaced; no unrelated module was deleted.

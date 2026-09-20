# Insight OS — second-pass engineering audit

Date: September 15, 2026

## Outcome

The existing Insight OS was audited and hardened in place. The canonical application remains `insight-dashboard`, the Python service remains `insight-gateway`, and the installed desktop shortcut still targets the unified root launcher. No alternate app, task system, CRM store, or SQL schema was introduced.

The connected sales workflow is operational: prospect → evidence-backed score → follow-up task → priced proposal → accepted/won conversion → one client and one onboarding project → dashboard revenue. The final isolated browser run produced exactly one accepted $42,000 proposal, $42,000 won implementation, one acquired customer, and one project. A V2 restore then replaced that workspace with a known $12,500 opportunity and recalculated weighted implementation to $5,000. All test records were removed afterward.

## Repository and runtime findings

- Canonical dashboard: `C:\Users\steve\Insight OS\insight-dashboard`, Vite/React/TypeScript, port 5173.
- Canonical gateway: `C:\Users\steve\Insight OS\insight-gateway`, Python, port 8787.
- Unified launcher: `C:\Users\steve\Insight OS\Launch Insight OS.ps1`.
- Desktop shortcut: `C:\Users\steve\Desktop\Insight OS.lnk`; target, quoted script path, working directory, and hidden PowerShell arguments are correct.
- The root website repository, archives, and Discovery-Agent scaffold are separate systems and were not repurposed.
- Existing uncommitted work was preserved.

## Hardening completed

### Durability, transactions, and restore

- Added an allowlisted, versioned V2 workspace envelope covering leads, clients, projects, proposals, knowledge, activity, tasks, and research.
- Current-format restore requires all eight sections, parses and validates all records and relationships before any write, and atomically replaces the full business workspace. Explicit `null` removes a section. Older partial files remain available only through an explicit `legacy-partial` path.
- Restore takes a local safety download first, rejects unsupported/unknown sections, duplicate IDs, dangling relationships, malformed dates/URLs/enums/pricing, and files above the UI size limit. Unrelated browser keys are never touched.
- Existing before-image journaling now has a short same-origin lease. An active second tab receives a busy error instead of recovering or overwriting the first tab's transaction; stale journals and leases recover deterministically.
- Repository writes now validate clients, projects, proposals, tasks, knowledge, and their relationships instead of relying only on form validation. Storage quota/corruption/busy errors remain visible.
- Failure injection covers conversion at each persisted boundary—client, project, lead, and task—then verifies exact rollback and safe retry. Accepted proposals and converted won prospects cannot silently regress.

### Revenue, follow-up, duplicates, and CSV

- Revenue definitions are centralized and tested. Seed examples, archived/on-hold records, and won/lost/nurture stages are excluded from active pipeline. Explicit 0% probability is respected. Won implementation and current contracted MRR are distinct from cash collection.
- Customers acquired counts unique linked clients, preventing duplicate conversion counts. Accepted proposal totals exclude sales tax and update the linked opportunity atomically.
- Nurture opportunities remain excluded from revenue but are included in due/missing-action attention queues. Managed task update, completion, deletion, and prospect follow-up fields stay synchronized.
- Strong duplicate batches fail atomically; weaker matches remain reviewable. Phone normalization now ignores extensions.
- CSV import rejects malformed quoting, text after a closing quote, duplicate/unknown/blank headers, oversized files/fields, and inconsistent columns. Export neutralizes spreadsheet formulas even after leading whitespace and preserves Unicode/quoted newlines.

### Security, integrations, performance, and branding

- User/provider URLs render only when parsed as `http` or `https`; unsafe schemes are not emitted as links. React text escaping remains intact and no HTML injection sink was found.
- OpenAI secrets remain in server/gateway environments; no frontend source imports a secret. The existing Supabase URL/anon key path remains public-by-design and row-level-security dependent.
- Dashboard and gateway health now expose and validate service, semantic version, build identity, project path, and required capabilities. A stale same-project listener is replaced only after PID/command-line verification; unrelated listeners fail closed. Gateway launch/restart writes an audit log.
- Heavy routes and optional Supabase code are split. The initial entry fell from about 540 kB to 406.86 kB uncompressed (111.15 kB gzip); Supabase is a deferred 208.35 kB chunk and is not preloaded for local-only mode. The Vite chunk warning is gone.
- Proposal preview uses the approved 976×976 light logo with `height:auto`. Its SHA-256 hash exactly matches the authoritative root asset. The unused dark asset is not substituted into active UI.

## Verification evidence

| Check | Result |
|---|---|
| Vitest business/UI rules | 51 passed across 8 files |
| Node private API adapter | 3 passed |
| Python gateway/launcher suite | 116 passed |
| Total automated tests | 170 passed |
| TypeScript + production build | Passed; no chunk-size warning |
| Lint | Passed |
| Live gateway health | `0.3.1`, build `insight-os-gateway-2026-09-15.1`, all 6 required capabilities |
| Live dashboard health | `0.3.1`, build `insight-os-dashboard-2026-09-15.1`, all 3 required capabilities |
| Gateway restart | Token-protected restart returned healthy with a new PID; repeated launch reused it |
| Browser sales workflow | $42,000 accepted/won, 1 client, 1 project, 1 customer acquired |
| Browser restore | Full replacement and recalculation verified; test records then removed |
| Browser console | No errors or warnings |
| Approved logo | Active copy is byte-identical to authoritative light asset |

## Data and schema changes

No SQL DDL, destructive migration, table rename, or V1 business-key replacement was made. Existing optional lead revenue/history/outreach, relationship IDs, proposal probability/close fields, research linkage, and managed task linkage remain backward-compatible. Two operational localStorage keys support the pending transaction journal and short lease. Downloaded backup files now use the V2 envelope; legacy partial import is retained for compatibility.

## Remaining risks and external verification

- Local mode is browser/profile/origin-specific and has finite quota. The lease serializes ordinary same-origin tab writes, but it is not multi-device synchronization and expires after fifteen seconds. Use full JSON backups.
- Supabase cloud backup was not live-tested because this checkout has no configured Supabase account. Cloud mode remains explicit snapshot backup/restore, not record-level merge.
- No paid AI request, Gmail/customer message, or other external side effect was used. Live provider research still depends on the owner's configured accounts; saved model findings remain subject to human review.
- The sandbox is not allowed to invoke the `.lnk` shell object or open the owner's default browser. It verified the shortcut definition, ran the same launcher command through service readiness, and confirmed the only blocked step was Windows `Start-Process` for the browser. The healthy no-browser path and repeated PID reuse passed. One owner-session double-click remains the only external desktop check.
- Financial values are CRM forecasts/contracted sales commitments, not invoices, collections, churn accounting, or recognized revenue. One prospect remains one opportunity.

## Safe next steps

1. Double-click the installed shortcut once in the normal Windows session and confirm it opens `http://localhost:5173/dashboard`.
2. Download and retain a full V2 JSON backup before clearing browser data or upgrading.
3. Configure and test Supabase only if cross-device manual backups are required; design record-level synchronization before enabling collaborative editing.
4. Exercise paid/live research only with explicit approval and keep externally sourced claims reviewed and cited.

# Historical Prospect Finder importer audit

Audit date: 2026-09-15

This records the importer path as it existed before the historical compatibility work. The audit is based on the implementation and tests in `src/modules/leads/finder`, the lead and research repositories, and the shared workspace transaction layer.

## Existing path

1. `FinderImport.tsx` owns the paste textarea. **Review results** calls `parseFinderReport(report)` and keeps the returned candidates only in React state.
2. `finder.contract.ts::parseFinderReport` caps input at 250,000 characters and chooses between JSON-looking input and a numbered human-readable report.
3. JSON-looking input is parsed and accepted only when the envelope is exactly `{ format: "insight-prospect-finder", version: 1, results: [...] }`. Extra envelope fields, extra result fields, invalid URLs/contact data/findings, empty reports, duplicate result IDs, and malformed JSON are rejected.
4. Numbered reports are split at numbered company headings. Labelled fields and Markdown links are extracted; directory/social links are not inferred as company websites. Each record is assigned a deterministic `chatgpt:<normalized name>:<domain>` external ID and sent through the same V1 result validator.
5. `normalizeFinderResult` allowlists the V1 result fields, normalizes URLs/contact/date values, validates evidence categories and kinds, builds an unevaluated lead draft, and converts summaries/recommendations/sources into linked research findings.
6. `FinderImport.tsx` renders one review card per candidate. Before this work, the card showed company, website, a compact industry/location line, the summary/findings, and a **Save to Insight OS** action. It did not show format provenance or a duplicate classification before save.
7. `finder.service.ts::saveFinderResult` revalidates the candidate and reruns `duplicateMatches` against the current lead repository at save time. Strong matches block new creation and can receive reviewed Finder research; weaker name matches require explicit review before a separate record can be created.
8. The save operation runs inside `workspaceTransaction`. It creates or safely updates the lead, creates linked research, records lead history, appends activity, and lets the existing lead lifecycle create the managed follow-up task. A failed write rolls the whole record operation back.
9. Existing-lead attachment preserves identity, pipeline state, schedule, score, and curated summary; it fills only empty contact fields and adds research. Repeating an identical attachment is idempotent.

## Existing schema and duplicate rules

- Finder V1 permits only the fields listed in `finder.contract.ts`; `id` and `companyName` are required.
- Lead storage remains `insight-os.lead-pipeline.v1`; imported Finder data is not saved in a separate raw-data store.
- `lead.rules.ts::duplicateMatches` compares normalized domain, normalized company name, case-insensitive email, and normalized phone. A domain match or more than one reason is considered strong.
- The historical audit helper separately compares domain, email, phone, and normalized company name plus location, but it was not connected to the review UI.

## Limitation addressed by this change

The JSON branch had no compatibility path: arrays, legacy envelopes, missing IDs, `summary`, `opportunities`, array-valued narrative fields, string sources, `classifiedFindings`, and `estimatedInsightValue` were rejected before review. Historical numbered reports were accepted, but their origin was not labelled and their legacy context was not visible. Duplicate status appeared only after a save attempt, and review cards had no explicit **Skip** or **Flag duplicate** action.

The compatibility implementation must therefore normalize only clearly historical input into an allowlisted V1 object, validate that object with the unchanged V1 validator, and continue to save only after a per-record explicit action.

## Implemented compatibility path

`finder.import.ts::stageFinderReport` now provides the non-writing staging boundary:

```text
raw paste
  → format detection
  → strict existing V1 parser OR historical JSON normalizer OR numbered-report parser
  → unchanged V1 candidate validation
  → read-only four-level duplicate analysis
  → full review set
  → explicit per-record import/skip/flag action
  → existing transactional save boundary
```

Historical mappings are `summary → researchSummary`, `opportunities → automationOpportunities`, array narratives → newline-joined text, source URL strings → source objects, and legacy grouped findings → supported flat findings. Grouped sourced facts without a per-fact source URL are deliberately classified as unverified; no source association is invented. `estimatedInsightValue` stays only in historical review context. Vanity phone letters are converted with the telephone keypad for the historical path only.

No suitable public ID helper existed, so the compatibility layer uses a deterministic FNV-1a strategy over normalized company name, normalized website domain, and normalized location. The readable company slug is included in the ID. Current V1 records must still supply IDs and receive no legacy transformation. The current Finder producer was not changed.

Duplicate staging compares normalized domain, email, phone, and company plus location, with same-name-only matches retained as a conservative possible match. Saving still reruns the existing repository check, so stale review state cannot bypass duplicate protection. Exact/probable matches are never automatically merged or overwritten.

The known five-company historical fixture is stored at `src/modules/leads/finder/fixtures/historical-five-lead.json`. It contains no credentials and exercises missing IDs, aliases, arrays, string sources, grouped findings, estimated value, special characters, and a vanity phone.

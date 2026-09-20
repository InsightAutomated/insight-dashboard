# Prospect Finder output contract

## Authority and scope

The Insight OS importer in `src/modules/leads/finder/finder.contract.ts` is the authority for Finder V1. The Prospect Finder currently runs as the pinned ChatGPT task **Insight Prospect Finder**; there is no local Finder endpoint or persisted Finder result store. This document is therefore the producer contract for that task and for any future local Finder implementation.

The importer was not changed as part of this work.

## Finder V1 envelope

Every run, whether it contains one company or many, must end with this exact envelope:

```json
{
  "format": "insight-prospect-finder",
  "version": 1,
  "results": []
}
```

The envelope permits only `format`, `version`, and `results`. Each result requires `id` and `companyName` and permits only these optional fields:

| Field | Finder V1 type / rule |
| --- | --- |
| `id` | Required non-empty string, maximum 200 characters; unique in the report |
| `companyName` | Required string, 2–250 characters |
| `discoveredAt` | `YYYY-MM-DD` or the supported UTC timestamp form |
| `website` | HTTP(S) URL without embedded credentials |
| `industry` | String |
| `city` | String |
| `state` | String |
| `location` | String |
| `phone` | Valid phone string |
| `email` | Valid email string |
| `primaryContact` | String |
| `contactRole` | String |
| `socialUrls` | Array of HTTP(S) URL strings |
| `companySummary` | String |
| `researchSummary` | String |
| `painPoints` | String, not an array |
| `automationOpportunities` | String, not an array |
| `recommendedService` | String |
| `outreachAngle` | String |
| `sources` | Array of `{ "url": "https://...", "title": "optional" }` objects |
| `findings` | Array of `{ category, kind, text, sourceUrl? }` objects |

Finding `category` must be one of `company`, `leadership`, `services`, `locations`, `customer-journey`, `technology`, `website-problems`, `workflow-problems`, `reviews`, `complaints`, `pain-points`, `automation-opportunities`, `competitors`, or `outreach-angle`. Finding `kind` must be `fact`, `inference`, or `unverified`. A `fact` must carry the particular HTTP(S) `sourceUrl` that supports it.

`summary`, `opportunities`, `classifiedFindings`, and `estimatedInsightValue` are not Finder V1 fields. Estimated value belongs in the human report only.

## Canonical Prospect Finder task instruction

Use the following as the standing output instruction for the external Prospect Finder task:

> Produce two outputs from one normalized prospect model. First, produce the rich human-readable report with ranked prospects, research, business details, maps/business data where useful, automation opportunities, estimated Insight value, personalized outreach angles, source links, and final ranking commentary. Then add `## INSIGHT OS IMPORT` and exactly one JSON object—no code fence or commentary after the heading—with `format: "insight-prospect-finder"`, `version: 1`, and a `results` array containing every reported company. Each result must have a stable unique `id` and `companyName`. It may contain only: `id`, `companyName`, `discoveredAt`, `website`, `industry`, `city`, `state`, `location`, `phone`, `email`, `primaryContact`, `contactRole`, `socialUrls`, `companySummary`, `researchSummary`, `painPoints`, `automationOpportunities`, `recommendedService`, `outreachAngle`, `sources`, and `findings`. `painPoints` and `automationOpportunities` must be strings. `sources` must be `{url,title?}` objects. `findings` must use the supported categories and `fact|inference|unverified`; every fact needs its supporting `sourceUrl`. Never emit `summary`, `opportunities`, `classifiedFindings`, `estimatedInsightValue`, maps, entity markup, widgets, or unusable citations in JSON. Keep estimated value, maps, and ranking prose in the human report. Omit unknown optional values rather than fabricating them. Validate the complete envelope before displaying it. Use this same envelope for one-company and multi-company runs, and never output a partial result object as the import block.

## Producer implementation

`finder.output.ts` implements the producer-side normalization and serialization boundary:

```text
raw research
    ↓
normalizeProspectFinderResult
    ├── rich human fields
    └── allowlisted Finder V1 result
             ↓
       validateFinderV1Report
             ↓
       serializeFinderV1
```

The serializer maps legacy `summary` to `researchSummary`, maps `opportunities` to `automationOpportunities`, joins legacy arrays into V1 strings, converts source URL strings to source objects, converts safely classifiable legacy findings, removes undefined/empty optional fields, strips report Markdown from machine strings, and validates with the existing importer validator before returning any import JSON. Unsupported raw research properties are never spread into the output.

If validation fails, `FinderOutputContractError` carries a generic `userMessage` for normal UI and a detailed `diagnostic` identifying the result index, offending field or validation reason, and expected fields for development logs. A caller must display neither a partial import block nor the internal stack trace.

# Prospect Finder Historical Summary

## Overview

Audit date: 2026-09-15

The audit covered the Insight OS repository, Finder documentation and tests, the complete readable history of the pinned ChatGPT task **Insight Prospect Finder**, the currently pasted live Finder report, and the live local lead workspace. No historical data was modified, merged, imported, or deleted.

The only non-synthetic historical Finder payload found was the current five-company report in the pinned task, also present unsaved in **Leads → Review Prospect Finder results**. The repository has no Finder result table, file cache, or local Finder endpoint. The task history exposed no older report pages. The live lead workspace contains two starter-example leads and no record with Prospect Finder provenance.

- Total historical prospect records found: **5**
- Total unique companies: **5**
- Exact duplicate groups: **0**
- Probable duplicate groups: **0**
- Possible duplicate groups: **0**
- Unique prospects: **5**
- Historical records already present in Insight OS: **0**
- Historical records not currently present in Insight OS: **5**

Synthetic QA fixtures such as Finder QA Marine, Alpha Kitchens, Bravo Plumbing, Charlie Screens, Delta Concrete, Echo HVAC, QA Docks, and QA Repairs were inspected but excluded from historical lead counts. The two `recordOrigin: seed` lead examples were also excluded.

## Lead Summary

### 1. Clean Rite Pressure Cleaning & Paver Sealing

- Website: https://cleanritepc.com/
- Industry: Pressure washing and paver sealing
- Location: 27930 Green Willow Run, Wesley Chapel, FL 33544
- Phone: 813-601-4524
- Email: rob@cleanritepc.com
- Primary contact: Rob Harris
- Contact role: Owner-Operator
- Social URLs: Not present in the source record
- Summary: Owner-operated exterior cleaning and paver sealing company. Rob Harris states that he quotes every job, performs every job and answers every call. Customers can submit an estimate form or text photos, receive a written scope, schedule work and receive post-job photos. The company also serves commercial and HOA customers.
- Pain points:
  - Inferred: The owner personally handles quoting, customer communication, scheduling and field work, creating a likely administrative capacity constraint.
  - Inferred: Photo-based estimate requests require manual interpretation and conversion into written scopes.
  - Inferred: Commercial and HOA work adds document handling such as COIs and photo reports.
- Automation opportunities:
  - Convert photo, text and website inquiries into structured customer and property records.
  - Classify requested surfaces and services and automatically request missing information.
  - Generate a quote worksheet and written-scope draft for owner approval.
  - Connect approved work to scheduling, reminders, before-and-after documentation and follow-up.
  - Add COI, property-manager and commercial photo-report workflows.
- Recommended service: Owner-Operator Quote and Job Workflow Automation
- Outreach angle: Rob, I noticed you're intentionally the person who answers the call, quotes the work and does the job. I wouldn't try to change that. What I can automate is everything around you: customer photos into a structured quote request, written scope, scheduling, before-and-after documentation and follow-up, so you stay personal without spending your evenings doing office work.
- Estimated Insight value: $1,000–$2,500 setup plus $125–$225 per month
- Discovered at: 2026-09-15
- Sources:
  - https://cleanritepc.com/
  - https://cleanritepc.com/about/
  - https://cleanritepc.com/capabilities-statement/
- Found in: Pinned ChatGPT task **Insight Prospect Finder**, current generated report; live review textarea (unsaved)
- Already exists in current lead database: No
- Duplicate classification: **UNIQUE** — no matching normalized domain, phone, email, or normalized company name plus location among the other historical records or the two current seed records.

### 2. Murray Mobile Home Services

- Website: https://murraymobileservices.com/
- Industry: Manufactured and mobile home repair, foundation and compliance services
- Location: 12021 Fairwinds Rd, Hudson, FL 34669
- Phone: 352-345-5383
- Email: Not present in the source record
- Primary contact: Not present in the source record
- Contact role: Not present in the source record
- Social URLs: Not present in the source record
- Summary: Family-operated manufactured-home contractor providing repair, foundation, leveling and HUD/FHA compliance work. The company describes a transaction workflow involving engineer reports, correction of listed deficiencies, reinspection and final certification, with coordination involving homeowners, agents, title companies, lenders and engineering firms.
- Pain points:
  - Compliance projects can involve an engineer report, deficiency corrections, reinspection and certification.
  - The company coordinates with multiple external parties including agents, lenders, title companies and engineers.
  - Inferred: Closing deadlines make missing documents, delayed corrections and unclear status particularly costly.
  - Inferred: Engineer reports likely require manual conversion into repair scopes and task lists.
- Automation opportunities:
  - Upload engineer reports and extract listed deficiencies into structured case tasks.
  - Track closing dates, correction status, reinspection and certification.
  - Maintain a clear “waiting on” status for each external party.
  - Automatically assemble before-and-after correction documentation.
  - Send milestone updates to agents, title companies, lenders and homeowners.
- Recommended service: Manufactured-Home Compliance Case Management Automation
- Outreach angle: Your FHA and HUD compliance work caught my attention because you're not just repairing a home—you're managing a transaction between the homeowner, engineer, agent, lender and title company against a closing deadline. An engineer report could become a tracked case automatically, including every deficiency, correction, photo, reinspection and outstanding document.
- Estimated Insight value: $2,500–$6,000 setup plus $250–$500 per month
- Discovered at: 2026-09-15
- Sources:
  - https://murraymobileservices.com/
  - https://murraymobileservices.com/mobile-home-hud-fha-compliance/
  - https://murraymobileservices.com/mobile-home-engineer-reports/
  - https://murraymobileservices.com/florida/hudson/mobile-home-engineer-report/
- Found in: Pinned ChatGPT task **Insight Prospect Finder**, current generated report; live review textarea (unsaved)
- Already exists in current lead database: No
- Duplicate classification: **UNIQUE** — no matching normalized domain, phone, email, or normalized company name plus location.

### 3. RN Metal Buildings

- Website: https://rnmetalbuildings.com/
- Industry: Custom metal buildings
- Location: Wesley Chapel, FL
- Phone: 813-755-0180
- Email: RNMetalbuildings@gmail.com
- Primary contact: Rodney
- Contact role: Primary published sales contact
- Social URLs: Not present in the source record
- Summary: Custom metal-building company selling garages, barns, commercial buildings and barndominiums. Its published process asks customers to submit building specifications, provides a free estimate within 72 hours and then arranges delivery and installation. Building configurations can vary by dimensions, colors, doors, windows and other options.
- Pain points:
  - Quotes depend on customer-supplied building specifications and customization choices.
  - Website pricing can vary by state and by selected options.
  - Inferred: Incomplete or inconsistent customer specifications can create sales follow-up and quote-preparation work.
  - Inferred: Quote-to-delivery status requires coordination after a sale is accepted.
- Automation opportunities:
  - Create a structured online building configurator for dimensions, options, location and intended use.
  - Validate submissions and automatically request missing specifications.
  - Generate a standardized salesperson quote worksheet.
  - Assign and track quote follow-up.
  - Convert accepted quotes into delivery and installation workflow records.
- Recommended service: Building Configuration and Quote Workflow Automation
- Outreach angle: Rodney, your website already asks buyers to configure a building and request a custom quote, but there are a lot of variables behind that request. I can make the website collect and organize a complete build specification before it reaches you, create the quote worksheet automatically and then track the customer from estimate through delivery and installation.
- Estimated Insight value: $2,000–$5,000 setup plus $200–$400 per month
- Discovered at: 2026-09-15
- Sources:
  - https://rnmetalbuildings.com/
  - https://rnmetalbuildings.com/contact-us/
  - https://rnmetalbuildings.com/product/metal-building-40x80x16-12/
- Found in: Pinned ChatGPT task **Insight Prospect Finder**, current generated report; live review textarea (unsaved)
- Already exists in current lead database: No
- Duplicate classification: **UNIQUE** — no matching normalized domain, phone, email, or normalized company name plus location.

### 4. Heritage Trail LLC

- Website: https://heritagetrail-fl.com/
- Industry: General contracting and construction
- Location: 5709 Gulf Dr, New Port Richey, FL 34652
- Phone: 727-243-2095
- Email: contactus@heritagetrail-fl.com
- Primary contact: Not present in the source record
- Contact role: Not present in the source record
- Social URLs: Not present in the source record
- Summary: Florida certified building contractor providing custom homes, remodels, additions, commercial work and concrete. The company describes managing projects from design and engineering through permitting, construction, inspections and final walkthrough, with project managers coordinating schedule, trades, budget and customer communication.
- Pain points:
  - Projects move through multiple phases including design, engineering, permitting, plan review, construction and inspections.
  - Project managers coordinate schedules, trades, budgets and customer communication.
  - Inferred: Multiple outside dependencies create risk of projects waiting on county review, subcontractors, documents or customer decisions.
  - Inferred: Project documentation can become fragmented across email, files, photos and communications.
- Automation opportunities:
  - Create a project control layer for permit, inspection and construction milestones.
  - Track dependencies using statuses such as waiting on customer, county or subcontractor.
  - Organize photos and documents automatically by project and phase.
  - Maintain change-order and customer-selection logs.
  - Generate recurring customer status summaries and project closeout packages.
- Recommended service: Construction Project Control and Document Workflow Automation
- Outreach angle: Your building guide lays out a very clear process from design and engineering through permit review, inspections and final walkthrough. That's where I see the opportunity—not replacing your project manager, but giving them one control layer that tracks documents, county comments, inspections, customer decisions and open dependencies automatically.
- Estimated Insight value: $4,000–$10,000 setup plus $350–$750 per month
- Discovered at: 2026-09-15
- Sources:
  - https://heritagetrail-fl.com/
  - https://heritagetrail-fl.com/building-guide
  - https://heritagetrail-fl.com/commercial
  - https://heritagetrail-fl.com/remodels
- Found in: Pinned ChatGPT task **Insight Prospect Finder**, current generated report; live review textarea (unsaved)
- Already exists in current lead database: No
- Duplicate classification: **UNIQUE** — no matching normalized domain, phone, email, or normalized company name plus location.

### 5. Pool Duck

- Website: https://poolduck.com/
- Industry: Pool maintenance and repair
- Location: Wesley Chapel / Zephyrhills, FL service area
- Phone: 844-404-DUCK
- Email: info@poolduck.com
- Primary contact: Justin Denham
- Contact role: Owner
- Social URLs: Not present in the source record
- Summary: Pool maintenance and repair company offering recurring weekly service, equipment repair, green-pool treatment and commercial service. Customers can schedule service online and choose cleaning, equipment repair, both or another request. Public company information identifies Justin Denham as owner. Service communications can include photos and chemical information after visits.
- Pain points:
  - Weekly service generates recurring chemistry, equipment and service information.
  - The business handles both routine recurring maintenance and exception workflows such as equipment repair and green pools.
  - Inferred: Technician findings need to trigger repair, customer communication or escalation workflows.
  - Inferred: Recurring service data has value beyond simple appointment completion.
- Automation opportunities:
  - Convert technician findings into automatic repair or escalation tasks.
  - Generate customer service reports from visit data, photos and chemistry results.
  - Maintain equipment-history records by pool.
  - Trigger estimate and follow-up workflows when technicians identify equipment problems.
  - Create commercial service logs and exception-management dashboards.
- Recommended service: Pool Service Exception Management and Service-to-Sales Automation
- Outreach angle: Justin, I wouldn't pitch Pool Duck another scheduling system. What interests me is the information your technicians generate every week: photos, chemistry, equipment condition and repair observations. I can automate what happens next when something is abnormal, including repair estimates, customer communication, equipment history and follow-up.
- Estimated Insight value: $2,000–$4,500 setup plus $200–$400 per month
- Discovered at: 2026-09-15
- Sources:
  - https://poolduck.com/
  - https://poolduck.com/contact-pool-duck/
  - https://poolduck.com/about-pool-duck/
  - https://poolduck.com/start-with-pool-duck/
  - https://poolduck.com/pool-service/weekly-pool-service/
- Found in: Pinned ChatGPT task **Insight Prospect Finder**, current generated report; live review textarea (unsaved)
- Already exists in current lead database: No
- Duplicate classification: **UNIQUE** — no matching normalized domain, phone, email, or normalized company name plus location.

## Duplicate Groups

No exact, probable, or possible duplicate groups were found among the five historical prospects.

The read-only analysis compares normalized website/domain first, then normalized phone, normalized email, and normalized company name plus location. A record is not automatically merged under any classification. The same checks found no match between these prospects and the two current seed records.

## Schema Issues Found

The retained payload is valid JSON and has the correct top-level `format`, `version`, and `results` envelope, so a partial copy is not the cause of this failure. All five results have the same structure; no single-company variant was present in history.

| Issue | Occurrence | Finder V1 requirement |
| --- | ---: | --- |
| Missing `id` | 5/5 | Every result requires a unique non-empty `id` |
| Unsupported `summary` | 5/5 | Use `researchSummary` or `companySummary` |
| Unsupported `classifiedFindings` | 5/5 | Use the flat `findings` array |
| `painPoints` emitted as an array | 5/5 | Must be a string |
| `automationOpportunities` emitted as an array | 5/5 | Must be a string |
| `sources` emitted as URL strings | 5/5 | Must be `{url,title?}` objects |
| `estimatedInsightValue` nested under `classifiedFindings` | 5/5 | Not supported; retain only in the human report |

The repository has no separate producer code path for the pinned ChatGPT Finder task. Before this fix, the human report and JSON were separately instructed prose outputs rather than two renderings of an enforced normalized model. That allowed report-oriented field names and shapes to drift into the JSON. Existing importer code also accepts numbered human-readable reports, but that compatibility parser is not a legacy JSON producer and was not changed.

## Recommended Import Mapping

This table is guidance for producer normalization and a future historical importer. No historical importer was implemented.

| Legacy field / shape | Finder V1 field / treatment |
| --- | --- |
| `summary` | `researchSummary` |
| `opportunities` | `automationOpportunities` |
| `painPoints: string[]` | `painPoints: string`, joined with newlines |
| `automationOpportunities: string[]` | `automationOpportunities: string`, joined with newlines |
| `sources: string[]` | `sources: {url,title?}[]` |
| `classifiedFindings.sourcedFacts` | `findings[]`; use `kind: fact` only when the individual supporting `sourceUrl` is known, otherwise demote to `unverified` |
| `classifiedFindings.inferences` | `findings[]` with `kind: inference` |
| `classifiedFindings.recommendations` | `findings[]` with `kind: inference` and an appropriate supported category |
| `classifiedFindings.estimatedInsightValue` or top-level `estimatedInsightValue` | Omit from Finder V1 JSON; preserve in the human report |
| Maps, entity markup, ranking commentary, and UI widgets | Omit from Finder V1 JSON; preserve useful information in the human report |

`opportunities` was not present in this retained five-record payload, but it is a known legacy alias identified in the reported failure scenario and is covered by the producer normalizer and tests.

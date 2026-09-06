# Insight OS

Insight OS is Insight Automated’s people-first business command center. It keeps prospects, follow-ups, clients, projects, proposals, tasks, knowledge, and research in one focused workspace.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

The AI Assistant uses the server-side `/api/openai` gateway. For local development, put `OPENAI_API_KEY` in `.env` and restart the development server. The key is read only by Vite's local server and is never included in the browser bundle. `OPENAI_MODEL` is optional and defaults to `gpt-5.4-mini`.

Without cloud environment variables, the app runs in local mode and preserves data in the current browser’s `localStorage`. Existing V1 storage keys remain unchanged; newer lead fields are added through safe normalization and legacy `qualified`/`proposal` stages are mapped to `discovery`/`proposal-sent` when read.

## Verify

```bash
npm run test
npm run lint
npm run build
```

## Deploy to Netlify

1. Import `https://github.com/InsightAutomated/insight-dashboard` into Netlify.
2. Netlify reads `netlify.toml`: build command `npm run build`, publish directory `dist`.
3. Deploy. The included SPA redirect makes `/leads`, `/tasks`, and other routes refresh safely.
4. For local-only mode, no environment variables are required.
5. For private cross-device backup, create a Supabase project, run `supabase/migrations/202608020001_insight_os_v1.sql`, and add the two variables below in Netlify’s environment settings.
6. To enable the AI Assistant, add `OPENAI_API_KEY` and optional `OPENAI_MODEL` in Netlify's environment settings. The deployed endpoint requires a valid Supabase user session.

Do not commit a real `.env` file. Netlify builds should use Node 20 or newer.

## Optional Supabase cloud access

Copy `.env.example` to `.env.local` and provide:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

When configured, Insight OS requires Supabase email/password authentication. Each user can explicitly save a private cloud backup or restore it on another device. Restore downloads a local safety copy before replacing matching Insight OS keys. Data is never silently uploaded, and unrelated browser storage is never touched.

The SQL migration enables row-level security so authenticated users can access only their own data. `business_records` is included for future record-level synchronization; V1 uses the safer user-controlled `workspace_snapshots` flow. Cloud behavior must be verified against the actual Supabase project before relying on it as the only backup.

## Private AI gateway

- The browser sends assistant messages to the same-origin `/api/openai` endpoint.
- The OpenAI key stays in the local development server or Netlify function environment.
- Deployed requests must include a valid Supabase access token; the gateway verifies it before calling OpenAI.
- Requests use the Responses API with `store: false`, and workspace records are not attached automatically.
- Keep `.env` local. Never use a variable beginning with `VITE_` for a secret.

## Data maintenance

- Export leads regularly from the Leads page as CSV.
- Use **Back up now** after meaningful work when cloud mode is enabled.
- Before clearing browser data, verify a recent CSV export or cloud backup exists.
- Do not change the existing `insight-os.*.v1` keys without adding a migration.
- The starter lead/knowledge/project records are clearly marked examples.

## Revenue workflow

1. Add or import a lead.
2. Set opportunity value, next action, and follow-up date.
3. Create tasks and work the Dashboard’s overdue/today queues.
4. Convert a won lead to a client.
5. Start a related project and proposal from the record.
6. Preview or print the proposal to PDF and update its status.
7. Accepted or declined lead proposals update the related lead outcome.

Editable outreach copy is in `docs/outreach-templates.md`.

## Current limitations

- Local mode is device/browser-specific.
- Cloud V1 is explicit snapshot backup/restore, not real-time per-record synchronization.
- Supabase and Netlify deployment require Steve’s own project/account access.
- Lead conversion creates a new client; duplicate detection is manual.
- Public prospect research is intentionally not bundled unless each record is verified from current public sources.

# Cloud-authoritative workspace operations

Insight OS Phase 0 + 1 keeps the existing nine-section V2 workspace envelope and business repositories, but changes the authority boundary:

1. Supabase Auth identifies the approved owner.
2. `workspace_heads` is the current complete workspace document and integer revision.
3. Existing synchronous business rules run against an isolated immutable copy of the acknowledged head.
4. `commit_workspace` performs one conditional `UPDATE ... WHERE revision = expectedRevision` and writes `workspace_versions` plus `workspace_mutation_receipts` in the same PostgreSQL transaction.
5. Only the acknowledged payload is published to the owner-scoped browser cache and UI.

The legacy `workspace_snapshots` table remains a manual recovery copy. It is not authoritative.

## Production prerequisites

1. Apply `supabase/migrations/202609150001_authoritative_workspace.sql` after the existing V1 migration.
2. Find the primary owner's UUID in Supabase Auth. Do not use an email address in the policy table.
3. As a database administrator, approve exactly that account:

   ```sql
   insert into public.approved_workspace_owners (user_id, note)
   values ('<AUTH_USER_UUID>', 'Primary Insight OS owner');
   ```

4. Disable public self-signup in Supabase Auth unless a separate approval workflow is deliberately introduced.
5. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the production build. Production fails closed without both values.
6. Configure server-only `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `OPENAI_API_KEY` for the hosted function. Never use or expose a service-role key in the browser.
7. Run `npm test`, `npm run build`, `npm run lint`, `npm run test:migrations`, and `git diff --check` before deployment.

`VITE_INSIGHT_LOCAL_ONLY=true` is an explicit development-only escape hatch. Production ignores it.

## First live migration of the current desktop workspace

Do this only from the primary Windows browser profile that currently contains the live local workspace.

1. Before deploying the cutover build, use the existing **Download full backup** action and store the V2 JSON file somewhere outside the project directory.
2. Keep the existing browser profile and its local storage intact. Do not clear site data.
3. Apply the migration and approve the owner UUID as described above.
4. Configure the cutover build on the primary desktop with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; do not enable `VITE_INSIGHT_LOCAL_ONLY`.
5. Start the cutover build at the exact origin and browser profile holding the legacy workspace (normally `http://localhost:5173`). A new hosted origin cannot read that origin's localStorage. Sign in with the approved owner account there.
6. If an authoritative workspace already appears, stop. Do not use the migration action; compare that authority with the saved V2 file and legacy desktop data first.
7. If no authority exists, Insight OS displays a validated nine-section summary from the legacy unscoped keys. Compare the counts with the desktop workspace and backup file.
8. Click **Migrate this local workspace once** exactly once. The client records the preview summary locally, preserves all original keys and IDs, and calls `initialize_workspace` for revision 1.
9. Wait for the cloud bar to show revision 1. If the response is uncertain, use **Retry the same migration operation**; do not start a new migration.
10. Download another full backup from the acknowledged cloud-backed UI and retain both the pre-cutover and post-cutover files.
11. Only after revision 1 and the post-cutover backup are verified, deploy the same build to the hosted URL and perform the second-browser verification below.

The migration never deletes or rewrites the legacy unscoped keys. Missing legacy sections are materialized as empty V1 documents; starter examples are not auto-published.

## Verify a second browser or device

1. Open the deployed Insight OS URL in a fresh browser profile or second device.
2. Sign in with the same approved owner account.
3. Confirm that business views do not mount until the cloud workspace finishes loading.
4. Confirm the cloud bar shows the same or newer revision as the primary desktop.
5. Compare counts and several stable IDs across Leads, Finder review history, Tasks, Research, Clients, Projects, Proposals, Knowledge, and Activity.
6. Put the first browser in the foreground and verify it refreshes after a committed change from the second browser. A stale open form must receive a conflict instead of silently overwriting the newer revision.
7. Disconnect the second device and reload. The last acknowledged cache may be read, but mutation controls must report the workspace as offline/read-only.

## Conflict and uncertain-response recovery

- A stale revision is rejected without changing cloud data. The latest head is fetched and the local form/draft remains for review and manual reapplication.
- A timed-out request retains its operation ID and exact candidate in memory. Retrying that operation returns the existing receipt if PostgreSQL already committed it.
- Do not recreate a timed-out Finder import, proposal conversion, or linked task/research action with a new operation ID until the original operation has been checked.
- File and legacy-cloud restores use the same expected-revision commit path and always create a new revision.

## Rollback

1. Stop writes by taking the hosted deployment out of service or restricting access to the approved owner.
2. Download the latest acknowledged full V2 backup. If the UI is unavailable, a database administrator must export the current `workspace_heads.payload` without altering its revision or history.
3. Preserve `workspace_heads`, `workspace_versions`, and `workspace_mutation_receipts`; do not drop, truncate, or down-migrate them.
4. Deploy the previous known-good application build at the original desktop origin.
5. The primary desktop's original unscoped workspace is still the pre-cutover rollback point. To retain work committed after cutover, use the previous build's validated file-restore flow to import the latest compatible V2 backup from step 2. If compatibility validation fails, stop and use the pre-cutover V2 safety file instead of hand-editing storage.
6. Keep the authoritative tables and revision history for forensic recovery. The old build ignores them; it must never be allowed to update them directly.
7. Before resuming Phase 1, stop local-only writes, export the rollback workspace, redeploy the cutover build, compare that file with the current authoritative head, and explicitly reconcile the two. Never reset the revision counter or overwrite the head outside `commit_workspace`.

## Known Phase 1 limits

- Conflicts are whole-workspace conflicts, including unrelated records.
- There is no offline mutation queue or automatic replay.
- There is no field-level merge or realtime correctness dependency.
- Version history is protected and readable under owner RLS, but there is not yet a general version-browser UI.
- The Windows gateway, Ollama/Qwen, Whisper, local files, diagnostics, restart, project opening, local usage/evidence files, and capture artifacts remain private and loopback-only.

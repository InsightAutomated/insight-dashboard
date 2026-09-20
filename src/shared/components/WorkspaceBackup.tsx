import { useRef, useState } from 'react'
import { supabase } from '../cloud/supabase'
import { commitWorkspaceMutation, workspaceCoordinator } from '../cloud/workspaceCoordinator'
import { exportLocalWorkspace, importLocalWorkspace, summarizeWorkspace, validateAuthoritativeWorkspace, type WorkspaceSnapshot } from '../workspaceSnapshot'

function downloadSnapshot(snapshot: WorkspaceSnapshot, prefix = 'insight-os-backup') {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function WorkspaceBackup() {
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function restore(input: unknown, source: string) {
    const replacement = validateAuthoritativeWorkspace(input)
    const summary = summarizeWorkspace(replacement)
    const preview = Object.entries(summary).map(([name, count]) => `${name}: ${count}`).join('\n')
    if (!confirm(`Restore this validated workspace as a new authoritative revision?\n\n${preview}\n\nA safety file will download first. If another device saves first, this restore will be rejected.`)) return
    downloadSnapshot(exportLocalWorkspace(), 'insight-os-safety-backup')
    await commitWorkspaceMutation(() => importLocalWorkspace(replacement), { kind: 'workspace.restore', source })
    setMessage(`Restore committed as revision ${workspaceCoordinator.revision}. The previous cloud version remains recoverable.`)
  }

  async function restoreLegacyCloud() {
    if (!supabase) return
    setBusy(true); setMessage('')
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError || !userData.user) throw userError ?? new Error('Sign in before restoring a recovery copy.')
      const { data, error } = await supabase.from('workspace_snapshots').select('payload').eq('user_id', userData.user.id).maybeSingle()
      if (error) throw error
      if (!data) throw new Error('No legacy cloud recovery copy exists for this account.')
      await restore(data.payload, 'legacy-cloud-backup')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cloud recovery failed. Existing records were preserved.')
    } finally { setBusy(false) }
  }

  async function updateLegacyRecoveryCopy() {
    if (!supabase) return
    setBusy(true); setMessage('')
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError || !userData.user) throw userError ?? new Error('Sign in before updating the recovery copy.')
      const { error } = await supabase.from('workspace_snapshots').upsert({ user_id: userData.user.id, payload: exportLocalWorkspace(), updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) throw error
      setMessage('Legacy cloud recovery copy updated. It is not the authoritative workspace.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The legacy recovery copy could not be updated.')
    } finally { setBusy(false) }
  }

  return <section className="panel"><h3>Workspace backup</h3><p>File backups and the legacy cloud copy remain recovery sources. Restores validate all nine sections and commit through the current cloud revision, preserving prior versions.</p><div className="record-actions"><button className="secondary-button" disabled={busy} onClick={() => { try { downloadSnapshot(exportLocalWorkspace()); setMessage('Backup download requested. Keep the downloaded file somewhere safe.') } catch (error) { setMessage(error instanceof Error ? error.message : 'Backup failed.') } }}>Download full backup</button><button className="secondary-button" disabled={busy} onClick={() => file.current?.click()}>Restore backup file</button>{supabase && <><button className="secondary-button" disabled={busy} onClick={() => void updateLegacyRecoveryCopy()}>Update legacy recovery copy</button><button className="secondary-button" disabled={busy} onClick={() => void restoreLegacyCloud()}>Restore legacy cloud copy</button></>}<input ref={file} className="visually-hidden" type="file" accept=".json,application/json" onChange={async (event) => { const input=event.currentTarget,selected=input.files?.[0];if(!selected)return;setBusy(true);setMessage('');try{if(selected.size>25_000_000)throw new Error('Backup exceeds 25 MB.');await restore(JSON.parse(await selected.text()), 'file-backup')}catch(error){setMessage(error instanceof Error?error.message:'Restore failed. Existing records were preserved.')}finally{input.value='';setBusy(false)}}}/></div>{message&&<p role="status">{message}</p>}</section>
}

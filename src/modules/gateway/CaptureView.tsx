import { useEffect, useRef, useState } from 'react'
import { insightGateway } from '../../shared/ai/insightGateway'
import { ViewHeading } from '../../shared/components/ViewHeading'

export function CaptureView() {
  const [file, setFile] = useState<File | null>(null)
  const [token, setToken] = useState('')
  const [status, setStatus] = useState('Checking local transcription…')
  const [transcript, setTranscript] = useState('')
  const [working, setWorking] = useState(false)
  const [recording, setRecording] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  useEffect(() => { insightGateway.captureStatus().then((value) => { setToken(value.token); setStatus(value.message) }).catch((error) => setStatus(error.message)) }, [])
  async function transcribe(target = file) {
    if (!target || !token) return
    setWorking(true); setTranscript(''); setStatus('Uploading securely to local Whisper…')
    try {
      const job = await insightGateway.transcribe(target, token)
      for (;;) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000))
        const result = await insightGateway.captureJob(job.id)
        if (result.state === 'done') { setTranscript(result.result?.text || 'No speech was detected.'); setStatus('Transcription complete'); break }
        if (result.state === 'failed') throw new Error(result.message || 'Transcription failed.')
        setStatus('Transcribing on this computer…')
      }
    } catch (caught) { setStatus(caught instanceof Error ? caught.message : 'Transcription failed.') }
    finally { setWorking(false) }
  }
  async function toggleRecording() {
    if (recording) { recorder.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunks.current = []
      const media = new MediaRecorder(stream)
      recorder.current = media
      media.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data) }
      media.onstop = () => { stream.getTracks().forEach((track) => track.stop()); const audio = new File(chunks.current, `insight-recording-${Date.now()}.webm`, { type: media.mimeType || 'audio/webm' }); setFile(audio); setRecording(false); setStatus('Recording ready to transcribe') }
      media.start(); setRecording(true); setStatus('Recording microphone…')
    } catch { setStatus('Microphone access was not available. Choose a recording instead.') }
  }
  function download() { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([transcript], { type: 'text/plain' })); link.download = `insight-transcript-${new Date().toISOString().slice(0, 10)}.txt`; link.click(); URL.revokeObjectURL(link.href) }
  return <>
    <ViewHeading eyebrow="CAPTURE" title="Turn recordings into words" description="Upload audio or record your microphone. Whisper runs locally and temporary audio is removed after processing." />
    <section className="panel capture-panel">
      <label className="capture-drop"><strong>{file ? file.name : 'Choose an audio or video recording'}</strong><span>WAV, MP3, M4A, MP4, WebM and other supported media · Up to 250 MB</span><input type="file" accept="audio/*,video/*" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
      <div className="capture-actions"><button className="primary-button" disabled={!file || working} onClick={() => transcribe()}>{working ? 'Transcribing…' : 'Transcribe recording'}</button><button className="secondary-button" disabled={working} onClick={toggleRecording}>{recording ? 'Stop recording' : 'Record microphone'}</button></div>
      <p className="capture-status" role="status">{status}</p>
      {transcript && <article className="transcript"><div><p className="eyebrow">TRANSCRIPT</p><button className="secondary-button" onClick={download}>Download text</button></div><p>{transcript}</p></article>}
    </section>
  </>
}

export async function handler() {
  return {
    statusCode: 404,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    body: JSON.stringify({ ok: false, message: 'The Insight gateway, Ollama, Whisper, local files, diagnostics, and system controls are available only on the private Windows host.' }),
  }
}

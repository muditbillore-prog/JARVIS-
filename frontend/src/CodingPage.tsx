import { useState } from 'react'

const API = 'http://127.0.0.1:8000/api/code-help'

type Mode = 'explain' | 'bugs' | 'improve'

const control = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
}

export default function CodingPage() {
  const [code, setCode] = useState('')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask(mode: Mode) {
    if (!code.trim() || busy) return
    setBusy(true)
    setError('')
    setReply('')
    try {
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, code }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Request failed.')
      }
      setReply(data.reply)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the backend.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="placeholder-page">
      <h1>Coding Agent</h1>
      <p>Paste code (up to 8000 characters). Do not paste passwords or API keys.</p>

      <textarea
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="Paste your code here"
        rows={10}
        maxLength={8000}
        style={{ ...control, width: '100%', maxWidth: 640, padding: 10, fontFamily: 'monospace' }}
      />

      <div style={{ display: 'flex', gap: 8 }}>
        <button style={{ ...control, padding: '8px 14px' }} disabled={busy} onClick={() => ask('explain')}>
          Explain
        </button>
        <button style={{ ...control, padding: '8px 14px' }} disabled={busy} onClick={() => ask('bugs')}>
          Find bugs
        </button>
        <button style={{ ...control, padding: '8px 14px' }} disabled={busy} onClick={() => ask('improve')}>
          Improve
        </button>
      </div>

      {busy && <p>JARVIS is thinking...</p>}
      {error && <p>{error}</p>}

      {reply && (
        <pre
          style={{
            whiteSpace: 'pre-wrap',
            textAlign: 'left',
            width: '100%',
            maxWidth: 640,
            padding: 14,
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.05)',
          }}
        >
          {reply}
        </pre>
      )}
    </section>
  )
}
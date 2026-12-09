import { useEffect, useState } from 'react'

const API = 'http://127.0.0.1:8000/api/memories'

type Memory = { id: number; content: string }

const control = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
}

export default function MemoryPage() {
  const [memories, setMemories] = useState<Memory[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  async function load() {
    try {
      const response = await fetch(API)
      if (!response.ok) throw new Error()
      setMemories(await response.json())
      setError('')
    } catch {
      setError('Could not load memories. Is the backend running?')
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Send a change to the backend, show its error text if it refuses, then reload.
  async function change(url: string, method: string, body?: object) {
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        setError(typeof data.detail === 'string' ? data.detail : 'That did not work.')
        return false
      }
      await load()
      return true
    } catch {
      setError('That did not work. Is the backend running?')
      return false
    }
  }

  async function addMemory() {
    if (!text.trim()) return
    if (await change(API, 'POST', { content: text })) setText('')
  }

  return (
    <section className="placeholder-page">
      <h1>Memory</h1>
      <p>Facts JARVIS remembers about you across chats ({memories.length} of 50).</p>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          addMemory()
        }}
        style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 480 }}
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="For example: my name is Mudit"
          maxLength={200}
          style={{ ...control, flex: 1, padding: 10 }}
        />
        <button type="submit" style={{ ...control, padding: '10px 16px' }}>
          Remember
        </button>
      </form>

      {error && <p>{error}</p>}
      {!error && memories.length === 0 && <p>Nothing saved yet.</p>}

      <ul style={{ listStyle: 'none', padding: 0, width: '100%', maxWidth: 480 }}>
        {memories.map((memory) => (
          <li key={memory.id} style={{ display: 'flex', gap: 10, padding: '8px 0' }}>
            <span style={{ flex: 1, textAlign: 'left' }}>{memory.content}</span>
            <button
              style={{ ...control, padding: '4px 10px' }}
              onClick={() => change(`${API}/${memory.id}`, 'DELETE')}
            >
              Forget
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
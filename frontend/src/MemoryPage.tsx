import { useEffect, useState } from 'react'

const API = 'http://127.0.0.1:8000/api/memories'
const SUGGEST_API = 'http://127.0.0.1:8000/api/memory-suggestions'

type Memory = { id: number; content: string }

const control = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
}

type Props = { conversationId: string | null }

export default function MemoryPage({ conversationId }: Props) {
  const [memories, setMemories] = useState<Memory[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [suggesting, setSuggesting] = useState(false)
  const [suggestNote, setSuggestNote] = useState('')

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

  // Ask the backend for facts worth remembering. Nothing is saved here.
  async function suggest() {
    if (!conversationId) return
    setSuggesting(true)
    setSuggestNote('')
    setSuggestions([])
    try {
      const response = await fetch(SUGGEST_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: conversationId }),
      })
      if (!response.ok) throw new Error()
      const data = await response.json()
      const found: string[] = Array.isArray(data.suggestions) ? data.suggestions : []
      setSuggestions(found)
      if (found.length === 0) setSuggestNote('Nothing new worth saving from this chat.')
    } catch {
      setSuggestNote('Could not get suggestions. Is the backend running?')
    } finally {
      setSuggesting(false)
    }
  }

  async function saveSuggestion(fact: string) {
    if (await change(API, 'POST', { content: fact })) {
      setSuggestions((current) => current.filter((item) => item !== fact))
    }
  }

  function dismissSuggestion(fact: string) {
    setSuggestions((current) => current.filter((item) => item !== fact))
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

      <div style={{ width: '100%', maxWidth: 480, textAlign: 'left', marginTop: 16 }}>
        <button
          onClick={suggest}
          disabled={!conversationId || suggesting}
          style={{ ...control, padding: '10px 16px', opacity: !conversationId ? 0.5 : 1 }}
        >
          {suggesting ? 'Thinking...' : 'Suggest from this chat'}
        </button>
        <p style={{ fontSize: 13, opacity: 0.7, margin: '6px 0' }}>
          {conversationId
            ? 'Sends your recent messages from the open chat to Gemini. You approve every fact before it is saved.'
            : 'Open a chat first, then come back here.'}
        </p>
        {suggestNote && <p>{suggestNote}</p>}

        {suggestions.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {suggestions.map((fact) => (
              <li key={fact} style={{ display: 'flex', gap: 8, padding: '8px 0' }}>
                <span style={{ flex: 1 }}>{fact}</span>
                <button
                  style={{ ...control, padding: '4px 10px' }}
                  onClick={() => saveSuggestion(fact)}
                >
                  Save
                </button>
                <button
                  style={{ ...control, padding: '4px 10px' }}
                  onClick={() => dismissSuggestion(fact)}
                >
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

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
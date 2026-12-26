import { useState } from 'react'

const CHATS_API = 'http://127.0.0.1:8000/api/conversations'

function read(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage is not available, so the setting is not kept.
  }
}

const card = {
  width: '100%',
  maxWidth: 560,
  textAlign: 'left' as const,
  padding: 16,
  border: '1px solid rgba(255, 255, 255, 0.2)',
  borderRadius: 12,
  background: 'rgba(255, 255, 255, 0.05)',
}

const control = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
  padding: '6px 12px',
}

const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }

export default function SettingsPage() {
  const [readAloud, setReadAloud] = useState(read('jarvis.readAloud', 'off') === 'on')
  const [language, setLanguage] = useState(read('jarvis.language', 'en-IN'))
  const [clapStart, setClapStart] = useState(read('jarvis.clapStart', 'off') === 'on')
  const [autoSend, setAutoSend] = useState(read('jarvis.autoSend', 'off') === 'on')
  const [wakeWord, setWakeWord] = useState(read('jarvis.wakeWord', 'off') === 'on')
  const [conversation, setConversation] = useState(read('jarvis.conversation', 'off') === 'on')
  const [message, setMessage] = useState('')

  function toggleReadAloud() {
    const next = !readAloud
    setReadAloud(next)
    save('jarvis.readAloud', next ? 'on' : 'off')
    setMessage('Saved. Reload the page to apply.')
  }
    function toggleConversation() {
    const next = !conversation
    setConversation(next)
    save('jarvis.conversation', next ? 'on' : 'off')
    setMessage('Saved.')
  }
    function toggleWakeWord() {
    const next = !wakeWord
    setWakeWord(next)
    save('jarvis.wakeWord', next ? 'on' : 'off')
    setMessage('Saved. Reload the page to apply.')
  }
  function toggleClapStart() {
    const next = !clapStart
    setClapStart(next)
    save('jarvis.clapStart', next ? 'on' : 'off')
    setMessage('Saved. Reload the page to apply.')
  }

  function toggleAutoSend() {
    const next = !autoSend
    setAutoSend(next)
    save('jarvis.autoSend', next ? 'on' : 'off')
    setMessage('Saved. Reload the page to apply.')
  }

  function changeLanguage(value: string) {
    setLanguage(value)
    save('jarvis.language', value)
    setMessage('Saved. Reload the page to apply.')
  }

  async function clearChats() {
    if (!window.confirm('Delete ALL chats? Tasks and memories are kept. This cannot be undone.')) return
    try {
      const response = await fetch(CHATS_API, { method: 'DELETE' })
      if (!response.ok) throw new Error()
      window.location.reload()
    } catch {
      setMessage('Could not clear chats. Is the backend running?')
    }
  }

  return (
    <section className="placeholder-page">
      <h1>Settings</h1>

      <div style={card}>
        <strong>Voice (when JARVIS starts)</strong>
        <div style={row}>
          <span>Read replies aloud</span>
          <button style={control} onClick={toggleReadAloud}>
            {readAloud ? 'On' : 'Off'}
          </button>
        </div>
        <div style={row}>
          <span>Voice language</span>
          <select
            value={language}
            onChange={(event) => changeLanguage(event.target.value)}
            style={control}
          >
            <option value="en-IN">English</option>
            <option value="hi-IN">Hindi</option>
          </select>
        </div>
                <div style={row}>
          <span>Conversation mode</span>
          <button style={control} onClick={toggleConversation}>
            {conversation ? 'On' : 'Off'}
          </button>
        </div>
                <div style={row}>
          <span>Wake word "Jarvis"</span>
          <button style={control} onClick={toggleWakeWord}>
            {wakeWord ? 'On' : 'Off'}
          </button>
        </div>
        <div style={row}>
          <span>Clap twice to start the mic</span>
          <button style={control} onClick={toggleClapStart}>
            {clapStart ? 'On' : 'Off'}
          </button>
        </div>
        <div style={row}>
          <span>Send automatically after speaking</span>
          <button style={control} onClick={toggleAutoSend}>
            {autoSend ? 'On' : 'Off'}
          </button>
        </div>
        <p style={{ fontSize: 13, opacity: 0.7, margin: '4px 0 0' }}>
          When on, this tab listens to the microphone volume only (nothing is recorded) and
          starts voice input after a double clap. Keep the JARVIS tab open.
        </p>
      </div>

      <div style={card}>
        <strong>Chat history</strong>
        <div style={row}>
          <span>Delete all chats (tasks and memories stay)</span>
          <button style={control} onClick={clearChats}>
            Clear all chats
          </button>
        </div>
      </div>

      {message && <p>{message}</p>}
    </section>
  )
}

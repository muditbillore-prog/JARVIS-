import { useEffect, useState } from 'react'

type Item = { type: 'chat' | 'task' | 'memory'; text: string; time: string }

const LABELS = {
  chat: 'Chat started',
  task: 'Task added',
  memory: 'Memory saved',
}

const button = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
  padding: '4px 10px',
}

export default function ActivityPage() {
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState('')

  async function load() {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/activity')
      if (!response.ok) throw new Error()
      setItems(await response.json())
      setError('')
    } catch {
      setError('Could not load activity. Is the backend running?')
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <section className="placeholder-page">
      <h1>Activity</h1>
      <p>Your latest chats, tasks and memories (up to 30).</p>
      <button style={button} onClick={load}>
        Refresh
      </button>

      {error && <p>{error}</p>}
      {!error && items.length === 0 && <p>Nothing here yet.</p>}

      <ul style={{ listStyle: 'none', padding: 0, width: '100%', maxWidth: 560 }}>
        {items.map((item, index) => (
          <li key={index} style={{ textAlign: 'left', padding: '8px 0' }}>
            <strong>{LABELS[item.type]}</strong>
            <span style={{ opacity: 0.6 }}> · {new Date(item.time).toLocaleString()}</span>
            <div>{item.text}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}
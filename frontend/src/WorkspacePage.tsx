import { useEffect, useState } from 'react'

const API = 'http://127.0.0.1:8000/api'

type Task = { id: number; title: string; done: boolean }
type Memory = { id: number; content: string }

const card = {
  width: '100%',
  maxWidth: 560,
  textAlign: 'left' as const,
  padding: 16,
  border: '1px solid rgba(255, 255, 255, 0.2)',
  borderRadius: 12,
  background: 'rgba(255, 255, 255, 0.05)',
}

const button = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
  padding: '4px 10px',
}

export default function WorkspacePage() {
  const [git, setGit] = useState('Loading...')
  const [tasks, setTasks] = useState<Task[]>([])
  const [memories, setMemories] = useState<Memory[]>([])
  const [error, setError] = useState('')

  async function load() {
    try {
      const [gitResponse, taskResponse, memoryResponse] = await Promise.all([
        fetch(`${API}/git`),
        fetch(`${API}/tasks`),
        fetch(`${API}/memories`),
      ])
      if (!gitResponse.ok || !taskResponse.ok || !memoryResponse.ok) throw new Error()
      setGit((await gitResponse.json()).status)
      setTasks(await taskResponse.json())
      setMemories(await memoryResponse.json())
      setError('')
    } catch {
      setError('Could not load the workspace. Is the backend running?')
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function forget(id: number) {
    try {
      const response = await fetch(`${API}/memories/${id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error()
      await load()
    } catch {
      setError('Could not delete that memory.')
    }
  }

  const openTasks = tasks.filter((task) => !task.done)

  return (
    <section className="placeholder-page">
      <h1>My Workspace</h1>
      {error && <p>{error}</p>}

      <div style={card}>
        <strong>Project: JARVIS</strong>
        <pre style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>{git}</pre>
        <button style={{ ...button, marginTop: 8 }} onClick={load}>
          Refresh
        </button>
      </div>

      <div style={card}>
        <strong>Open tasks ({openTasks.length})</strong>
        {openTasks.length === 0 && <p>Nothing left to do.</p>}
        <ul style={{ paddingLeft: 18, margin: '8px 0 0' }}>
          {openTasks.map((task) => (
            <li key={task.id}>{task.title}</li>
          ))}
        </ul>
      </div>

      <div style={card}>
        <strong>Saved memories ({memories.length})</strong>
        {memories.length === 0 && <p>Nothing saved yet.</p>}
        <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
          {memories.map((memory) => (
            <li key={memory.id} style={{ display: 'flex', gap: 10, padding: '4px 0' }}>
              <span style={{ flex: 1 }}>{memory.content}</span>
              <button style={button} onClick={() => forget(memory.id)}>
                Forget
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
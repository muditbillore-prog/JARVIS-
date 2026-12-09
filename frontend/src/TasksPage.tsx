import { useEffect, useState } from 'react'

const API = 'http://127.0.0.1:8000/api/tasks'

type Task = { id: number; title: string; done: boolean }
const control = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
}

export default function TasksPage({ onCount }: { onCount: (open: number, done: number) => void }) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  async function load() {
    try {
      const response = await fetch(API)
      if (!response.ok) throw new Error()
            const data: Task[] = await response.json()
      setTasks(data)
            onCount(
        data.filter((task) => !task.done).length,
        data.filter((task) => task.done).length
      )
      setError('')
    } catch {
      setError('Could not load tasks. Is the backend running?')
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Send a change to the backend, then reload the list.
  async function change(url: string, method: string, body?: object) {
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      if (!response.ok) throw new Error()
      await load()
      return true
    } catch {
      setError('That did not work. Is the backend running?')
      return false
    }
  }

  async function addTask() {
    if (!title.trim()) return
    if (await change(API, 'POST', { title })) setTitle('')
  }

  return (
    <section className="placeholder-page">
      <h1>Tasks</h1>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          addTask()
        }}
        style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 480 }}
      >
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task"
          maxLength={200}
          style={{ ...control, flex: 1, padding: 10 }}
        />
        <button type="submit" style={{ ...control, padding: '10px 16px' }}>
          Add
        </button>
      </form>

      {error && <p>{error}</p>}
      {!error && tasks.length === 0 && <p>No tasks yet.</p>}

      <ul style={{ listStyle: 'none', padding: 0, width: '100%', maxWidth: 480 }}>
        {tasks.map((task) => (
          <li key={task.id} style={{ display: 'flex', gap: 10, padding: '8px 0' }}>
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => change(`${API}/${task.id}`, 'PATCH', { done: !task.done })}
            />
            <span
              style={{
                flex: 1,
                textAlign: 'left',
                textDecoration: task.done ? 'line-through' : 'none',
              }}
            >
              {task.title}
            </span>
            <button style={{ ...control, padding: '4px 10px' }} onClick={() => change(`${API}/${task.id}`, 'DELETE')}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
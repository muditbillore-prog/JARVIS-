import { useEffect, useState } from 'react'

type ModelInfo = {
  provider: string
  model: string
  gemini_key_set: boolean
  youtube_key_set: boolean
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

const row = { display: 'flex', justifyContent: 'space-between', padding: '6px 0' }

export default function ModelsPage() {
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('http://127.0.0.1:8000/api/models')
      .then((response) => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(setInfo)
      .catch(() => setError('Could not load model info. Is the backend running?'))
  }, [])

  return (
    <section className="placeholder-page">
      <h1>AI Models</h1>
      {error && <p>{error}</p>}
      {!info && !error && <p>Loading...</p>}

      {info && (
        <>
          <div style={card}>
            <strong>Language model</strong>
            <div style={row}>
              <span>Provider</span>
              <span>{info.provider}</span>
            </div>
            <div style={row}>
              <span>Model</span>
              <span>{info.model}</span>
            </div>
            <div style={row}>
              <span>Gemini API key</span>
              <span>{info.gemini_key_set ? 'Set' : 'Missing'}</span>
            </div>
          </div>

          <div style={card}>
            <strong>Extras</strong>
            <div style={row}>
              <span>YouTube API key (opens the first video directly)</span>
              <span>{info.youtube_key_set ? 'Set' : 'Missing'}</span>
            </div>
            <div style={row}>
              <span>Voice input and read-aloud</span>
              <span>Run in your browser</span>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
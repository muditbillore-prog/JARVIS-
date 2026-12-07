import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import './monolith.css'
import JarvisScene from './JarvisScene.tsx'
import type { AiState } from './JarvisScene.tsx'

const showSceneTest = new URLSearchParams(window.location.search).has('scene')

const TEST_NODES = [
  { name: 'ACTIONS', hint: 'CLICK TO TEST' },
  { name: 'VOICE', hint: 'CLICK TO TEST' },
  { name: 'GIT', hint: 'CLICK TO TEST' },
  { name: 'MEMORY', hint: 'CLICK TO TEST' },
]

function SceneTest() {
  const [aiState, setAiState] = useState<AiState>('IDLE')

  return (
    <>
      <JarvisScene
        aiState={aiState}
        nodes={TEST_NODES}
        onNodeClick={(index) => console.log('node clicked:', TEST_NODES[index].name)}
      />
      <div style={{ position: 'fixed', top: 16, left: 16, zIndex: 10, display: 'flex', gap: 8 }}>
        {(['IDLE', 'LISTENING', 'PROCESSING', 'RESPONDING'] as AiState[]).map((s) => (
          <button key={s} onClick={() => setAiState(s)}>
            {s}
          </button>
        ))}
      </div>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{showSceneTest ? <SceneTest /> : <App />}</StrictMode>,
)

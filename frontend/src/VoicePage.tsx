import VoiceControls from './VoiceControls'
import type { useSpeechOutput } from './useSpeechOutput'

type Props = {
  isListening: boolean
  isSending: boolean
  speechError: string
  chatError: string
  toggleListening: () => void
  speech: ReturnType<typeof useSpeechOutput>
  prompt: string
  setPrompt: (value: string) => void
  onSend: () => void
  lastReply: string
}

const control = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: '1px solid rgba(255, 255, 255, 0.3)',
  borderRadius: 8,
  color: 'white',
}

export default function VoicePage(props: Props) {
  const { isListening, isSending, prompt } = props

  return (
    <section className="placeholder-page">
      <h1>Voice Assistant</h1>

      <button
        type="button"
        onClick={props.toggleListening}
        disabled={isSending}
        style={{
          ...control,
          width: 120,
          height: 120,
          borderRadius: '50%',
          fontSize: 16,
          boxShadow: isListening ? '0 0 30px rgba(255, 255, 255, 0.7)' : 'none',
        }}
      >
        {isListening ? 'Listening... tap to stop' : 'Tap to speak'}
      </button>

      <p>{isSending ? 'JARVIS is thinking...' : isListening ? 'I am listening.' : 'Say or type something.'}</p>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          props.onSend()
        }}
        style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 480 }}
      >
        <input
          value={prompt}
          onChange={(event) => props.setPrompt(event.target.value)}
          placeholder="Your words appear here"
          style={{ ...control, flex: 1, padding: 10 }}
        />
        <button
          type="submit"
          disabled={!prompt.trim() || isSending || isListening}
          style={{ ...control, padding: '10px 16px' }}
        >
          Send
        </button>
      </form>

      <VoiceControls speech={props.speech} />

      {(props.speechError || props.chatError) && <p>{props.speechError || props.chatError}</p>}

      {props.lastReply && (
        <div style={{ width: '100%', maxWidth: 480, textAlign: 'left' }}>
          <strong>JARVIS</strong>
          <p style={{ whiteSpace: 'pre-wrap' }}>{props.lastReply}</p>
        </div>
      )}
    </section>
  )
}
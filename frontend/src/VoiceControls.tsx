import type { SpeechLanguage, useSpeechOutput } from './useSpeechOutput'

type Props = {
  speech: ReturnType<typeof useSpeechOutput>
}

export default function VoiceControls({ speech }: Props) {
  return (
    <div className="composer-tools">
      <button
        type="button"
        className="composer-tool"
        onClick={speech.toggleEnabled}
        aria-pressed={speech.enabled}
      >
        <span>Read aloud: {speech.enabled ? 'On' : 'Off'}</span>
      </button>

      <select
        aria-label="Voice language"
        value={speech.language}
        onChange={(event) => speech.changeLanguage(event.target.value as SpeechLanguage)}
      >
        <option value="en-IN">English</option>
        <option value="hi-IN">Hindi</option>
      </select>

      <select
        aria-label="Voice"
        value={speech.voiceName}
        onChange={(event) => speech.setVoiceName(event.target.value)}
      >
        <option value="">Default voice</option>
        {speech.voices.map((voice) => (
          <option key={voice.name} value={voice.name}>
            {voice.name}
          </option>
        ))}
      </select>
    </div>
  )
}
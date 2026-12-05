import { useEffect, useRef, useState } from 'react'

export type SpeechLanguage = 'en-IN' | 'hi-IN'

// Remove symbols that should not be read aloud
function cleanForSpeech(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, ' code block. ')
    .replace(/[*_`#]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .trim()
}

export function useSpeechOutput() {
  const [enabled, setEnabled] = useState(false)
  const [language, setLanguage] = useState<SpeechLanguage>('en-IN')
  const [voiceName, setVoiceName] = useState('')
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([])

  // The latest settings, even if they change while waiting for a reply
  const settings = useRef({ enabled, language, voiceName })
  useEffect(() => {
    settings.current = { enabled, language, voiceName }
  }, [enabled, language, voiceName])

  // Browsers often load the voice list a moment after the page opens
  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth) return

    const loadVoices = () => setAllVoices(synth.getVoices())
    loadVoices()
    synth.addEventListener('voiceschanged', loadVoices)

    return () => {
      synth.removeEventListener('voiceschanged', loadVoices)
      synth.cancel()
    }
  }, [])

  const voices = allVoices.filter((voice) => voice.lang === language)

  const stopSpeaking = () => window.speechSynthesis?.cancel()

  const speak = (text: string) => {
    const synth = window.speechSynthesis
    const current = settings.current
    if (!synth || !current.enabled) return

    const utterance = new SpeechSynthesisUtterance(cleanForSpeech(text))
    const matching = synth.getVoices().filter((voice) => voice.lang === current.language)
    const voice = matching.find((item) => item.name === current.voiceName) ?? matching[0]

    utterance.lang = current.language
    if (voice) utterance.voice = voice

    synth.cancel()
    synth.speak(utterance)
  }

  const toggleEnabled = () => {
    if (enabled) stopSpeaking()
    setEnabled(!enabled)
  }

  const changeLanguage = (next: SpeechLanguage) => {
    stopSpeaking()
    setLanguage(next)
    setVoiceName('')
  }

  return {
    enabled,
    language,
    voiceName,
    voices,
    speak,
    stopSpeaking,
    toggleEnabled,
    changeLanguage,
    setVoiceName,
  }
}
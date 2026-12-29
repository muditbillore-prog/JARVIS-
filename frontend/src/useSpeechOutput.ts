import { useEffect, useRef, useState } from 'react'

export type SpeechLanguage = 'en-IN' | 'hi-IN'
// Read a saved setting (the Settings page stores these in the browser).
function loadSetting(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

// Remove symbols that should not be read aloud
function cleanForSpeech(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, ' code block. ')
    .replace(/[*_`#]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .trim()
}

export function useSpeechOutput() {
    const [enabled, setEnabled] = useState(loadSetting('jarvis.readAloud', 'off') === 'on')
  const [language, setLanguage] = useState<SpeechLanguage>(
    loadSetting('jarvis.language', 'en-IN') === 'hi-IN' ? 'hi-IN' : 'en-IN'
  )
  // The chosen voice is remembered separately for each language
  const [voiceNames, setVoiceNames] = useState<Record<SpeechLanguage, string>>({
    'en-IN': '',
    'hi-IN': '',
  })
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([])

  // The latest settings, even if they change while waiting for a reply
  const settings = useRef({ enabled, voiceNames })
  useEffect(() => {
    settings.current = { enabled, voiceNames }
  }, [enabled, voiceNames])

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

  const voiceName = voiceNames[language]
  const voices = allVoices.filter((voice) => voice.lang === language)

  const stopSpeaking = () => window.speechSynthesis?.cancel()

  const speak = (text: string) => {
    const synth = window.speechSynthesis
    const current = settings.current
    if (!synth || !current.enabled) return

    const utterance = new SpeechSynthesisUtterance(cleanForSpeech(text))
    // Hindi (Devanagari) text gets a Hindi voice, everything else an English one
    const replyLanguage: SpeechLanguage = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN'
    const chosen = current.voiceNames[replyLanguage]
    const matching = synth.getVoices().filter((voice) => voice.lang === replyLanguage)
        // English: prefer a calm British male voice. Hindi: prefer a natural male voice.
    const british =
      replyLanguage === 'en-IN'
        ? synth.getVoices().find((item) => item.lang === 'en-GB' && /ryan.*natural/i.test(item.name))
        : undefined
    const male = matching.filter((item) => /prabhat|madhur|ravi|hemant/i.test(item.name))
        // One multilingual voice, so Hindi and English sound the same
    const emma = synth.getVoices().find((item) => /emma.*multilingual/i.test(item.name))
    const voice =
      matching.find((item) => item.name === chosen) ??
      emma ??
      british ??
      male.find((item) => /natural/i.test(item.name)) ??
      male[0] ??
      matching[0]

    utterance.lang = voice?.lang ?? replyLanguage
    utterance.rate = 1.1
        // Tell the app when JARVIS has finished speaking
    utterance.onend = () => window.dispatchEvent(new Event('jarvis:spoke'))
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
  }

  const setVoiceName = (name: string) => {
    setVoiceNames({ ...voiceNames, [language]: name })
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
import { useEffect, useRef, useState } from 'react'

// Minimal types for the browser's speech recognition feature
type SpeechResultEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => Recognition

function getRecognitionConstructor(): RecognitionConstructor | undefined {
  const browser = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

export function useSpeechInput(onText: (text: string) => void, language = 'en-IN') {
  const [isListening, setIsListening] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const recognitionRef = useRef<Recognition | null>(null)

  // Turn the microphone off if the app closes
  useEffect(() => () => recognitionRef.current?.abort(), [])

  const toggleListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      return
    }

    const SpeechRecognition = getRecognitionConstructor()
    if (!SpeechRecognition) {
      setSpeechError('Voice input is not supported here. Try Chrome or Edge.')
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = language
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(' ')
        .trim()
      if (text) onText(text)
    }

    recognition.onerror = (event) => {
      setSpeechError(
        event.error === 'not-allowed'
          ? 'Microphone access is blocked. Allow it in your browser settings.'
          : `Voice input failed (${event.error}). Please try again.`
      )
    }

    recognition.onend = () => {
      recognitionRef.current = null
      setIsListening(false)
    }

    setSpeechError('')
    recognitionRef.current = recognition
    recognition.start()
    setIsListening(true)
  }

  return { isListening, speechError, toggleListening }
}
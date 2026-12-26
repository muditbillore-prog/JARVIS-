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

// Stop listening this long after the last word is heard (milliseconds).
const SILENCE_STOP_MS = 1500
// Stop listening if nothing is heard at all for this long (milliseconds).
const NOTHING_HEARD_STOP_MS = 8000
// Saying only one of these ends a conversation
const STOP_WORDS =
  /^(?:ok(?:ay)?\s+)?(?:bye(?:\s+bye)?|goodbye|stop(?:\s+listening)?|that'?s all|bas|बस)(?:\s+jarvis)?[.!?]?$/i

function getRecognitionConstructor(): RecognitionConstructor | undefined {
  const browser = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

type Options = {
  // Called after listening ends, with everything that was heard (only if something was heard).
  onFinished?: (text: string) => void
}

export function useSpeechInput(
  onText: (text: string) => void,
  language = 'en-IN',
  options: Options = {}
) {
  const [isListening, setIsListening] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const recognitionRef = useRef<Recognition | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  // Always use the newest callbacks, even though listening started earlier.
  const onTextRef = useRef(onText)
  const onFinishedRef = useRef(options.onFinished)
  useEffect(() => {
    onTextRef.current = onText
    onFinishedRef.current = options.onFinished
  })

  const clearTimer = () => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current)
      timerRef.current = undefined
    }
  }

  // Turn the microphone off if the app closes
  useEffect(
    () => () => {
      clearTimer()
      recognitionRef.current?.abort()
    },
    []
  )

  const toggleListening = () => {
        if (recognitionRef.current) {
      window.dispatchEvent(new Event('jarvis:stop'))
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
    recognition.interimResults = true

    let heard = ''
    const stopAfter = (milliseconds: number) => {
      clearTimer()
      timerRef.current = window.setTimeout(() => recognition.stop(), milliseconds)
    }

    recognition.onresult = (event) => {
      heard = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(' ')
        .trim()
      // Every new word restarts the silence countdown.
      stopAfter(SILENCE_STOP_MS)
    }

    recognition.onerror = (event) => {
      // "no-speech" and "aborted" are normal ways to end, not problems.
      if (event.error === 'no-speech' || event.error === 'aborted') return
      setSpeechError(
        event.error === 'not-allowed'
          ? 'Microphone access is blocked. Allow it in your browser settings.'
          : `Voice input failed (${event.error}). Please try again.`
      )
    }

    recognition.onend = () => {
      clearTimer()
      recognitionRef.current = null
      setIsListening(false)
            if (STOP_WORDS.test(heard)) {
        window.dispatchEvent(new Event('jarvis:stop'))
      } else if (heard) {
        onTextRef.current(heard)
        onFinishedRef.current?.(heard)
      } else {
        window.dispatchEvent(new Event('jarvis:silent'))
      }
    }

    setSpeechError('')
    recognitionRef.current = recognition
    recognition.start()
    setIsListening(true)
    stopAfter(NOTHING_HEARD_STOP_MS)
  }

  return { isListening, speechError, toggleListening }
}
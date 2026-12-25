import { useEffect, useRef } from 'react'

type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult:
    | ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  abort: () => void
}

const WAKE_WORD = /jarvis|जार्विस/i

// Waits for the word "Jarvis", answers "Yes, Sir", then calls onWake.
export function useWakeWord(enabled: boolean, paused: boolean, onWake: () => void) {
  const onWakeRef = useRef(onWake)
  useEffect(() => {
    onWakeRef.current = onWake
  })

  useEffect(() => {
    if (!enabled || paused) return

    const browser = window as unknown as {
      SpeechRecognition?: new () => Recognition
      webkitSpeechRecognition?: new () => Recognition
    }
    const SpeechRecognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
    if (!SpeechRecognition) return

    let cancelled = false
    let woke = false
    let recognition: Recognition | null = null
    let timer: number | undefined

    const answer = () => {
      let done = false
      const finish = () => {
        if (done || cancelled) return
        done = true
        window.clearTimeout(timer)
        onWakeRef.current()
        // If the normal mic did not start, go back to waiting.
        timer = window.setTimeout(start, 2000)
      }

      const reply = new SpeechSynthesisUtterance('Yes, Sir')
      const voice = window.speechSynthesis
        .getVoices()
        .find((item) => item.lang === 'en-GB' && /ryan.*natural/i.test(item.name))
      reply.lang = voice?.lang ?? 'en-IN'
      if (voice) reply.voice = voice
      reply.onend = finish
      reply.onerror = finish
      timer = window.setTimeout(finish, 3000)
      window.speechSynthesis.speak(reply)
    }

    function start() {
      if (cancelled || !SpeechRecognition) return
      woke = false
      const current = new SpeechRecognition()
      recognition = current
      current.lang = 'en-IN'
      current.continuous = true
      current.interimResults = true

      current.onresult = (event) => {
        // Ignore anything heard while JARVIS itself is talking.
        if (woke || window.speechSynthesis.speaking) return
        const heard = Array.from(event.results)
          .slice(event.resultIndex)
          .map((result) => result[0].transcript)
          .join(' ')
        if (WAKE_WORD.test(heard)) {
          woke = true
          current.abort()
          answer()
        }
      }
      current.onerror = (event) => {
        if (event.error === 'not-allowed') cancelled = true
      }
      // The browser stops listening now and then, so start again.
      current.onend = () => {
        if (!woke && !cancelled) timer = window.setTimeout(start, 500)
      }
      current.start()
    }

    start()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      recognition?.abort()
    }
  }, [enabled, paused])
}
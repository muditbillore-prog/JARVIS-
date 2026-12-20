import { useEffect, useRef, useState } from 'react'

// ----- Settings you can tune -----
// How loud a clap must be (0 to 1). Lower = more sensitive, higher = needs a louder clap.
const MIN_LEVEL = 0.12
// A clap must also be this many times louder than the room's background noise.
const NOISE_MULTIPLE = 4
// The second clap must come between these two times after the first (milliseconds).
const MIN_GAP_MS = 150
const MAX_GAP_MS = 800
// After a double clap is heard, ignore everything for this long (milliseconds).
const COOLDOWN_MS = 3000
// How often the volume is checked (milliseconds).
const CHECK_EVERY_MS = 20

// Listens to the microphone volume only. Nothing is recorded or sent anywhere.
// When `enabled` is true and two quick claps are heard, `onDoubleClap` is called.
export function useClapStart(enabled: boolean, onDoubleClap: () => void) {
  const [clapError, setClapError] = useState('')

  // Keep the newest callback without restarting the microphone every render.
  const callbackRef = useRef(onDoubleClap)
  useEffect(() => {
    callbackRef.current = onDoubleClap
  })

  useEffect(() => {
    if (!enabled) return

    let stopped = false
    let stream: MediaStream | null = null
    let context: AudioContext | null = null
    let timer: number | undefined

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        })
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        context = new AudioContext()
        const resume = () => {
          context?.resume()
        }
        if (context.state === 'suspended') {
          // Browsers want one click on the page before they allow audio.
          document.addEventListener('pointerdown', resume, { once: true })
          setClapError('Click anywhere on the page once to switch clap start on.')
        }

        const analyser = context.createAnalyser()
        analyser.fftSize = 1024
        context.createMediaStreamSource(stream).connect(analyser)
        const samples = new Float32Array(analyser.fftSize)

        let noiseFloor = 0.01
        let firstClapAt = 0
        let ignoreUntil = 0
        let wasLoud = false

        timer = window.setInterval(() => {
          if (context?.state !== 'running') return
          setClapError((current) => (current ? '' : current))

          analyser.getFloatTimeDomainData(samples)
          let sum = 0
          for (const value of samples) sum += value * value
          const level = Math.sqrt(sum / samples.length)
          const now = performance.now()

          const isLoud = level > MIN_LEVEL && level > noiseFloor * NOISE_MULTIPLE
          if (!isLoud) {
            // Learn the room's normal noise slowly.
            noiseFloor = noiseFloor * 0.98 + level * 0.02
          }

          // A clap is the moment the volume jumps up, not the time it stays loud.
          const clapStarted = isLoud && !wasLoud
          wasLoud = isLoud
          if (!clapStarted || now < ignoreUntil) return

          const gap = now - firstClapAt
          if (firstClapAt && gap >= MIN_GAP_MS && gap <= MAX_GAP_MS) {
            firstClapAt = 0
            ignoreUntil = now + COOLDOWN_MS
            callbackRef.current()
          } else {
            firstClapAt = now
          }
        }, CHECK_EVERY_MS)
      } catch {
        setClapError('Clap start needs microphone access. Allow it in your browser settings.')
      }
    }

    start()

    // Turn everything off when the switch is turned off or the page closes.
    return () => {
      stopped = true
      setClapError('')
      if (timer !== undefined) window.clearInterval(timer)
      stream?.getTracks().forEach((track) => track.stop())
      context?.close()
    }
  }, [enabled])

  return { clapError }
}
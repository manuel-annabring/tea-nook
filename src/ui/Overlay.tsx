import { useProgress } from '@react-three/drei'
import { useEffect, useState } from 'react'
import { connectAmbientAudio } from '../audio/ambientAudio.ts'
import { LOADER_FADE_MS, TEAS } from '../config/look.ts'
import { useCoarsePointer } from '../input/useCoarsePointer.ts'
import { useStore } from '../store/useStore.ts'

function Loader() {
  const ready = useStore((s) => s.sceneReady)
  const progress = useProgress((s) => s.progress)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!ready) return
    const id = window.setTimeout(() => setGone(true), LOADER_FADE_MS)
    return () => window.clearTimeout(id)
  }, [ready])
  if (gone) return null
  return (
    <div className="loader" data-ready={ready} role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
      <div className="loader-title">Tea Nook</div>
      <div className="loader-track">
        <div className="loader-bar" style={{ transform: `scaleX(${Math.min(1, progress / 100)})` }} />
      </div>
    </div>
  )
}

/**
 * Tea name after a click. Every click moves `teaIndex` (the tea cycles through 4), so a change of `teaIndex` equals a
 * click; the first render shows nothing. The `key` restarts the CSS fade on every change.
 */
function TeaName() {
  const teaIndex = useStore((s) => s.teaIndex)
  const [seen, setSeen] = useState({ index: teaIndex, count: 0 })
  if (seen.index !== teaIndex) setSeen({ index: teaIndex, count: seen.count + 1 })
  if (seen.count === 0) return null
  return (
    <div key={seen.count} className="pill tea-name" aria-live="polite">
      {TEAS[teaIndex]?.name}
    </div>
  )
}

/** The hint fades out after the first click (the first change of `teaIndex`) and stays gone (D-137, Manuel's choice in the phase 3 review). */
function Hint() {
  const teaIndex = useStore((s) => s.teaIndex)
  const [first] = useState(teaIndex)
  const [used, setUsed] = useState(false)
  const coarse = useCoarsePointer()
  if (!used && teaIndex !== first) setUsed(true)
  return (
    <p className="pill hint" data-gone={used}>
      {`Drag to orbit · ${coarse ? 'Tap' : 'Click'} the mug to change tea`}
    </p>
  )
}

/**
 * Morning / evening switch. A real button with `aria-pressed` (pressed = evening) and a constant label, so a screen
 * reader reads "Evening, toggle button, pressed". Space and Enter work as on any button. It only dispatches the store
 * action; `TimeOfDay` does the transition.
 */
function TimeToggle() {
  const evening = useStore((s) => s.timeOfDay === 'evening')
  return (
    <button type="button" className="pill toggle time-toggle" aria-pressed={evening} onClick={() => useStore.getState().toggleTimeOfDay()}>
      <span className="switch" aria-hidden="true" />
      Evening
    </button>
  )
}

/**
 * Ambient sound switch (pressed = sound on). The click must reach the store synchronously: the audio context is created
 * inside this user gesture (`src/audio/`).
 */
function SoundToggle() {
  const on = useStore((s) => !s.muted)
  return (
    <button type="button" className="pill toggle sound-toggle" aria-pressed={on} onClick={() => useStore.getState().toggleMuted()}>
      <span className="switch" aria-hidden="true" />
      Sound
    </button>
  )
}

/** The switches, stacked top-right. Shown once the scene is ready, so they cannot be hit under the loader. */
function Toggles() {
  const ready = useStore((s) => s.sceneReady)
  if (!ready) return null
  return (
    <div className="toggles">
      <TimeToggle />
      <SoundToggle />
    </div>
  )
}

export function Overlay() {
  useEffect(() => connectAmbientAudio(), [])
  return (
    <div className="overlay">
      <h1 className="title">Tea Nook</h1>
      <Toggles />
      <TeaName />
      <Hint />
      <Loader />
    </div>
  )
}

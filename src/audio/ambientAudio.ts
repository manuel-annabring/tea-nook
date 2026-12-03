import { AMBIENT_AUDIO } from '../config/look.ts'
import { assetUrl } from '../lib/assetUrl.ts'
import { useStore } from '../store/useStore.ts'
import { createAmbientPlayer, type AmbientDebug, type AmbientPlayer } from './ambientPlayer.ts'

let active: AmbientPlayer | null = null

/** Live state of the ambient loop (read by the dev hooks). */
export function ambientDebug(): AmbientDebug | null {
  return active?.debug() ?? null
}

async function loadLoop(signal: AbortSignal): Promise<ArrayBuffer> {
  const url = assetUrl(AMBIENT_AUDIO.file)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response.arrayBuffer()
}

/**
 * iOS 16.4 and later: Web Audio counts as background sound by default and the ringer switch silences it. The sound here
 * only starts when the visitor switches it on, so it is declared as playback. Elsewhere the property does not exist.
 */
function createAudibleContext(): AudioContext {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } }
  if (audioSession) audioSession.type = 'playback'
  return new AudioContext()
}

/**
 * Connects the ambient loop to `muted` in the store and returns the disconnect function. The store calls its listeners
 * synchronously inside `set`, so an unmute from a click handler still runs inside the user gesture.
 */
export function connectAmbientAudio(): () => void {
  // Sound can only start from a gesture, so a fresh connection is always off (matters on hot reload).
  useStore.getState().setMuted(true)
  const player = createAmbientPlayer(
    {
      createContext: createAudibleContext,
      loadData: loadLoop,
      isHidden: () => document.visibilityState === 'hidden',
      onFail: (error) => {
        console.warn('Ambient sound could not be started', error)
        useStore.getState().setMuted(true)
      },
      onStall: () => useStore.getState().setMuted(true),
    },
    AMBIENT_AUDIO,
  )
  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.muted !== previous.muted) player.setWanted(!state.muted)
  })
  document.addEventListener('visibilitychange', player.syncVisibility)
  active = player
  return () => {
    unsubscribe()
    document.removeEventListener('visibilitychange', player.syncVisibility)
    player.dispose()
    if (active === player) active = null
  }
}

import { useSyncExternalStore } from 'react'
import { COARSE_POINTER_QUERY } from '../lib/coarsePointer.ts'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(COARSE_POINTER_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** True while the primary pointer is a finger. Follows changes (a tablet that gets a mouse). */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(COARSE_POINTER_QUERY).matches)
}

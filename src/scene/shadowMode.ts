import type { ShadowMode } from '../config/look.ts'
import { qualitySettings } from './quality.ts'

/** The shadow mode in use: the one of the quality tier, or in dev the `?shadow=off|live|static` URL override (for measuring). */
export function getShadowMode(): ShadowMode {
  if (import.meta.env.DEV) {
    const param = new URLSearchParams(window.location.search).get('shadow')
    if (param === 'off' || param === 'live' || param === 'static') return param
  }
  return qualitySettings.shadow
}

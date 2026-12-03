import { QUALITY, type QualityTier } from '../config/look.ts'
import { COARSE_POINTER_QUERY } from '../lib/coarsePointer.ts'
import { selectQuality } from '../lib/quality.ts'

/**
 * The one quality flag (slice 5.3), decided once on load: the DPR cap of the canvas, the dust count and the sun shadow
 * follow it through `qualitySettings`, nothing else does. It never changes while the page runs, so no shader, light or
 * buffer is rebuilt for it.
 */
export const quality = selectQuality(window.location.search, window.matchMedia(COARSE_POINTER_QUERY).matches, import.meta.env.DEV)

export const qualitySettings: QualityTier = QUALITY[quality]

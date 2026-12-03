import type { QualityName } from '../config/look.ts'

/**
 * Which quality tier runs: `low` when the primary pointer is coarse (phones and tablets, where fill rate is the cost),
 * else `high`. In dev `?quality=low|high` overrides it. `search` is `location.search`.
 */
export function selectQuality(search: string, coarsePointer: boolean, dev: boolean): QualityName {
  if (dev) {
    const param = new URLSearchParams(search).get('quality')
    if (param === 'low' || param === 'high') return param
  }
  return coarsePointer ? 'low' : 'high'
}

import { Box3, Raycaster, Vector2, Vector3, type Camera, type Object3D } from 'three'
import { TOUCH } from '../config/look.ts'
import { TEA_BAG_NAMES } from '../nook/contract.ts'
import { TEA_BAG_HIT_PREFIX } from '../nook/teaSelection.ts'
import { nearestTarget, type ScreenRect } from '../lib/touchTargets.ts'
import { useStore } from '../store/useStore.ts'

const MUG = 'Mug'

export interface TapHit {
  /** `Mug` or `TeaBagHit_<i>`. */
  name: string
  /** `exact`: the ray hit the prop or its click box. `near`: it missed both, but fell inside the prop's hit area. */
  how: 'exact' | 'near'
}

const HIT_NAMES = TEA_BAG_NAMES.map((_, i) => `${TEA_BAG_HIT_PREFIX}${i}`)

function named(scene: Object3D, names: readonly string[]): Object3D[] {
  return names.map((name) => {
    const object = scene.getObjectByName(name)
    if (!object) throw new Error(`${name} is missing from the scene (SPEC.md section 5)`)
    return object
  })
}

/** The tap target a hit object stands for (a part of the mug, a tea bag packet or its click box), or null. */
function targetName(object: Object3D): string | null {
  for (let n: Object3D | null = object; n; n = n.parent) {
    if (n.name === MUG || n.name.startsWith(TEA_BAG_HIT_PREFIX)) return n.name
    const bag = TEA_BAG_NAMES.findIndex((name) => name === n?.name)
    if (bag >= 0) return `${TEA_BAG_HIT_PREFIX}${bag}`
  }
  return null
}

/** Screen rectangle (client pixels) of the bounding box of everything under `object`. */
function screenRect(object: Object3D, camera: Camera, view: DOMRect): ScreenRect {
  const box = new Box3().setFromObject(object)
  const corner = new Vector3()
  const rect = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        corner.set(x, y, z).project(camera)
        const sx = view.left + ((corner.x + 1) / 2) * view.width
        const sy = view.top + ((1 - corner.y) / 2) * view.height
        rect.left = Math.min(rect.left, sx)
        rect.right = Math.max(rect.right, sx)
        rect.top = Math.min(rect.top, sy)
        rect.bottom = Math.max(rect.bottom, sy)
      }
    }
  }
  return rect
}

/** The tappable props with their screen rectangles at the current camera. */
export function tapTargets(scene: Object3D, camera: Camera, element: Element): { name: string; rect: ScreenRect }[] {
  const view = element.getBoundingClientRect()
  return named(scene, [MUG, ...HIT_NAMES]).map((object) => ({ name: object.name, rect: screenRect(object, camera, view) }))
}

/**
 * What a finger tap at a client position means, in this order: (1) the mug or tea bag packet that is seen there (ray
 * against those meshes, nearest first); (2) the invisible tea bag click boxes a mouse uses; (3) the enlarged hit areas
 * (`nearestTarget`). So no box or enlarged area takes a tap from a prop the finger is really on. Runs once per tap, not
 * per frame.
 */
export function resolveTap(scene: Object3D, camera: Camera, element: Element, clientX: number, clientY: number): TapHit | null {
  const view = element.getBoundingClientRect()
  const ndc = new Vector2(((clientX - view.left) / view.width) * 2 - 1, -((clientY - view.top) / view.height) * 2 + 1)
  const raycaster = new Raycaster()
  raycaster.setFromCamera(ndc, camera)
  for (const group of [[MUG, ...TEA_BAG_NAMES], HIT_NAMES]) {
    const first = raycaster.intersectObjects(named(scene, group), true)[0]
    const name = first ? targetName(first.object) : null
    if (name) return { name, how: 'exact' }
  }
  const near = nearestTarget(tapTargets(scene, camera, element), clientX, clientY, TOUCH.hitPaddingPx, TOUCH.minHitPx)
  return near ? { name: near.name, how: 'near' } : null
}

/** The mug cycles to the next tea, a bag selects its own. */
export function applyTap(name: string): void {
  const store = useStore.getState()
  if (name === MUG) store.nextTea()
  else store.setTea(Number(name.slice(TEA_BAG_HIT_PREFIX.length)))
}

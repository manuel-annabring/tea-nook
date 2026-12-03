import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { lazy, Suspense } from 'react'
import { ACESFilmicToneMapping, NeutralToneMapping, NoToneMapping, PCFShadowMap } from 'three'
import { BACKGROUND_COLOR, CAMERA, TONE } from '../config/look.ts'
import { PointerProbe } from '../input/PointerProbe.tsx'
import { Nook } from '../nook/Nook.tsx'
import { ReadySignal } from '../ui/ReadySignal.tsx'
import { CameraDirector } from './CameraDirector.tsx'
import { Lights } from './Lights.tsx'
import { qualitySettings } from './quality.ts'
import { getShadowMode } from './shadowMode.ts'
import { TimeOfDay } from './TimeOfDay.tsx'

// Dev-only verification hooks and panel visibility (see CLAUDE.md Commands).
const DevHooks = import.meta.env.DEV ? lazy(() => import('../dev/DevHooks.tsx')) : null
const DevPanel = import.meta.env.DEV ? lazy(() => import('../dev/DevPanel.tsx')) : null
const DevSteam = import.meta.env.DEV ? lazy(() => import('../dev/DevSteam.tsx')) : null
const DevLights = import.meta.env.DEV ? lazy(() => import('../dev/DevLights.tsx')) : null
const DevRays = import.meta.env.DEV ? lazy(() => import('../dev/DevRays.tsx')) : null

const TONE_MAPPINGS = { neutral: NeutralToneMapping, aces: ACESFilmicToneMapping, none: NoToneMapping } as const
const glProps = { toneMapping: TONE_MAPPINGS[TONE.mapping], toneMappingExposure: TONE.exposure }
// three r186 removed PCFSoftShadowMap: PCFShadowMap is the soft one (hardware PCF plus a blur radius on the light).
const shadows = getShadowMode() === 'off' ? false : { type: PCFShadowMap }
const dpr: [number, number] = [1, qualitySettings.dprMax]
// Contract names of the steam markers; the probe derives its plane heights from them.
const STEAM_MARKERS = { tea: 'Steam_Tea', kettle: 'Steam_Kettle' } as const

export default function Scene() {
  return (
    <>
      {DevPanel ? (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      ) : null}
      <Canvas dpr={dpr} shadows={shadows} gl={glProps} camera={{ fov: CAMERA.fov, near: CAMERA.near, far: CAMERA.far }}>
        <color attach="background" args={[BACKGROUND_COLOR]} />
        <Lights />
        <TimeOfDay />
        <Suspense fallback={null}>
          <Nook />
          <CameraDirector />
          <ReadySignal />
        </Suspense>
        <PointerProbe markers={STEAM_MARKERS} />
        {DevSteam ? (
          <Suspense fallback={null}>
            <DevSteam />
          </Suspense>
        ) : null}
        {DevLights ? (
          <Suspense fallback={null}>
            <DevLights />
          </Suspense>
        ) : null}
        {DevRays ? (
          <Suspense fallback={null}>
            <DevRays />
          </Suspense>
        ) : null}
        {DevHooks ? (
          <Suspense fallback={null}>
            <DevHooks />
          </Suspense>
        ) : null}
        {/* Orbit limits, target and pose are owned by `CameraDirector` (they depend on the screen format). */}
        <OrbitControls makeDefault enableDamping enablePan={false} />
      </Canvas>
    </>
  )
}

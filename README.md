# Tea Nook

A cozy, stylized low-poly 3D diorama of a kitchen tea nook for the web. The star is the custom-shader steam rising from the tea mug and the kettle. Built as a portfolio piece for 3D web work.

Live: https://manuel-annabring.github.io/tea-nook/

![The nook in the evening: steam rising from the mug and the kettle, the pendant lamp glowing, low sun through the window](docs/tea-nook-evening.jpg)

*Evening look, default landscape view. A capture of the 3D canvas from the development build, without the HTML overlay.*

Every push to `main` runs the `deploy.yml` workflow (typecheck, lint, test, build) and publishes the result to GitHub Pages. A fork needs Pages enabled first (Settings > Pages > Source: GitHub Actions).

## What is in the scene

- Steam from the mug and the kettle, made with a custom shader ([how it works](#how-the-steam-works)). The mug steam and the tea in the mug change colour with the selected tea (Earl Grey, Green, Chamomile, Hibiscus).
- Morning and evening. The sun, the fill lights, the sky in the window, the steam tint and the page colours blend from one look to the other. The page starts in the morning and does not remember the choice.
- A pendant lamp over the worktop. It is off in the morning; in the evening the shade glows and a warm point light (without shadows) comes on.
- Light rays from the window that follow the direction of the sun, also during the change.
- Dust motes drifting in the room, brighter inside the window beam. The objects in the room do not shade the rays or the dust.
- An ambient loop (room tone and boiling water). Sound is off until you turn it on.

## Controls

- The page opens on the whole room and zooms in towards the mug. A press, a wheel step or a key press stops the zoom where it is.
- Drag to orbit, scroll or pinch to zoom. Orbit and zoom are limited, and there is no panning. The default camera and the zoom range differ between portrait and landscape screens.
- Click or tap the mug to change to the next tea, or click or tap a tea bag in the box to pick that tea.
- The "Evening" switch at the top right changes between morning and evening, the "Sound" switch below it turns the ambient loop on and off. Both are real buttons that also work from the keyboard.
- Move the mouse over the scene, or drag a finger across it, and the steam leans away.

## Touch, quality tier, reduced motion

- Touch has its own tap recogniser with hit areas that are larger than the small props. It was checked in the iOS Simulator (iPhone 17, Safari): taps on the mug and a tea bag, orbit drag, pinch, both switches, and the page itself not scrolling or zooming. The finger push on the steam was checked with synthetic events in a desktop browser and was seen active during a swipe in the simulator. **Touch has not been checked on a real phone or tablet.**
- Known issue, iOS Simulator only: the window-shaped sun patch on the worktop is missing there. The same scene with `BasicShadowMap` shows it, so the `PCFShadowMap` shadow lookup is the suspect. On a real iPhone the sun patch is there.
- A device whose primary pointer is coarse gets the low quality tier: pixel ratio capped at 1.5 (instead of 2), 130 dust motes (instead of 260) and a sun shadow map that is only redrawn when the sun moves (instead of every frame).
- With `prefers-reduced-motion` there is no intro zoom (the page opens on the default view), the change between morning and evening is instant, and the loader and switch transitions are off. Steam, rays and dust keep moving.

## How the steam works

The code is in `src/shaders/steam.*.glsl`, `src/nook/steamMaterial.ts`, `src/nook/steamGeometry.ts`, `src/nook/Steam.tsx` and `src/lib/steamMath.ts`.

### Geometry

Each steam column is one plane, 1 unit tall, with 16 x 48 segments. The vertex shader scales it to the steam height, narrows it towards the opening, and turns it around the vertical axis to face the camera (a cylindrical billboard). The width segments matter: twist and pointer push move vertices, and a plane with only two edge columns would just stretch. The base follows a marker in the Blender model (`Steam_Tea`, `Steam_Kettle`). Frustum culling is off because the shader moves vertices outside the geometry's bounds.

### Noise

At startup, `src/lib/perlin.ts` fills a tileable 128 x 128 two-channel Perlin noise texture from a fixed seed, one per steam, so no image is downloaded. The red channel drives the twist and the drift, the green channel the opacity mask. The fragment shader reads it once per fragment. The mask coordinate scrolls with the rise phase, so the pattern travels upwards; two thresholds (`uCut`) turn the smooth noise into streaks.

### Vertex shader: shape and motion

With `h` running from 0 at the opening to 1 at the top:

1. **Width:** `base + (1 - base) * h^power`.
2. **Twist:** each height slice rotates around the vertical axis by `twistMax * h^twistPower`, multiplied by a noise value between -1 and 1 that scrolls with the phase. A power above 1 keeps the base calm.
3. **Drift:** two slow noise samples over time move the column sideways, growing with `h^2`.
4. **Pointer push:** vertices move horizontally away from the pointer by `strength * (1 - smoothstep(0, radius, distance))^power * smoothstep(0, anchor, h)`. The last factor holds the base on the mug.

The pointer position comes from a ray cast against a horizontal plane at the middle height of each column (`src/input/PointerProbe.tsx`). It is written to the Zustand store as plain numbers, read only inside the frame loop, and damped into the uniforms there, so moving the mouse causes no React re-render.

### Fragment shader: opacity

The noise mask is multiplied by a fade in at the bottom and out at the top, by a soft left and right edge, and by a facing term that weakens the sheet where the twist turns it edge-on. The colour is `uColor * uTint`, the opacity is the mask times `uDensity * uTintOpacity`. There is no lighting. The shader ends with three's tone mapping and colour space chunks.

### Uniforms

| Uniform | Meaning |
|---|---|
| `uTime` | seconds; drives the sideways drift |
| `uPhase` | accumulated rise phase; scrolls the mask and the twist noise |
| `uColor`, `uDensity` | colour and opacity of the selected tea or of the kettle |
| `uTint`, `uTintOpacity` | time-of-day multipliers on top of those |
| `uHeight` | column height in meters |
| `uNoise`, `uNoiseScale`, `uCut` | noise texture, its tiling, mask thresholds |
| `uTwistMax`, `uTwistPower` | twist angle at the top and curve shape |
| `uWidthBase`, `uWidthPower` | width at the opening and curve shape |
| `uWind` | sideways drift at the top, meters |
| `uFadeIn`, `uFadeOut` | heights where the column has faded in and starts to fade out |
| `uFacing` | strength of the edge-on softening, 0 to 1 |
| `uPointer`, `uPointerRadius`, `uPointerStrength`, `uPointerPower`, `uPointerAnchor` | pointer position and push shape |
| `uPointerBlend` | 0 when the pointer is away, 1 when it pushes, damped |

There is no speed uniform. The CPU adds `delta * speed` to `uPhase` every frame. With `uTime * uSpeed` in the shader, easing the speed from one tea to the next would make the whole pattern jump.

The uniform objects are created once per material and only their values are changed, never replaced.

### One material, two sets of values

Mug and kettle steam come from the same `createSteamMaterial` function and the same GLSL. They differ in uniform values: the kettle steam is nearly white, denser, taller, narrower at the spout and uses its own noise. Only the mug steam follows the selected tea, with colour, density and speed damped towards the new values; the time-of-day tint applies to both.

### Tests

The twist, width, height fade and pointer push formulas exist twice: in GLSL (`steam.common.glsl`) and in TypeScript (`src/lib/steamMath.ts`). The TypeScript versions and the Perlin generator have unit tests. The GLSL itself is not executed by any test; the two copies are kept in step by hand.

## Main decisions

| Decision | Instead of | Why |
|---|---|---|
| Plain `ShaderMaterial` for the steam | patching a lit material with `onBeforeCompile`; drei's `shaderMaterial` helper | steam is unlit and needs full control of vertices and alpha; the helper added nothing needed |
| One camera-facing plane per column | an open tube; crossed planes | a twisting round tube barely shows its twist, crossed planes look thin edge-on. Limit: seen from straight above the billboard collapses, so the camera cannot orbit there |
| Noise texture generated at startup | noise computed in GLSL; a shipped PNG | one texture read per fragment, no asset to load, testable |
| Normal alpha blending, no depth write, both sides drawn | additive blending | additive blew out on the cream background; the steam must not hide itself or what is behind it; the twist can turn the back of the plane to the camera |
| Rise phase accumulated on the CPU | `uTime * uSpeed` | the speed can change smoothly without a jump |
| Pointer through a ray-plane intersection | an invisible mesh to hit | it does not get in the way of clicks on the props |
| GLB from Blender, component generated with gltfjsx, behaviour in wrapper components | hand-editing the generated file | the model can be regenerated at any time; code finds parts by agreed names |
| One damped blend value drives the whole time of day | separate animations per light and colour | nothing can drift apart |
| The lamp light is always in the scene, at intensity 0 in the morning | adding it in the evening | three recompiles the lit materials when the number of lights changes |
| Rays, sun patch and bright dust all follow the live sun position | separate hand-set directions | they stay consistent during the change |
| One quality flag, decided on load from the pointer type | adapting to the measured frame rate | simple and predictable; tablets get the low tier too |
| The audio context is created inside the first click on "Sound" | starting audio on load | browsers require a user gesture, and nobody gets sound unasked |
| Shared state in Zustand (tea, time of day, mute, pointer), the interface as plain HTML over the canvas | state inside components | per-frame code reads the store directly without re-rendering |

## Performance

Measured on an Apple M1 Pro in an embedded desktop browser pane, production build: 44 draw calls on the high tier (1280 x 720) and 28 on the low tier (390 x 844 emulation, 44 while the shadow is redrawn during a change of the time of day), with average frame times of a few milliseconds when the frame loop is run back to back. This is a proxy, not a frame rate: the pane throttles `requestAnimationFrame`, and neither a real phone nor a throttled CPU was measured. Full table with method and limits: `STATUS.md`, "Budget table (slice 5.5)". The JavaScript is one chunk of about 1.28 MB (357 kB gzipped).

## Run

```
npm install
npm run dev        # dev server, open /tea-nook/
npm run build      # type-check and production build
npm run preview    # serve the build at /tea-nook/
npm run typecheck && npm run lint && npm test
```

Node 22.13 or newer, or 24 (the strictest of the Vite, Vitest and ESLint requirements).

## Stack

three, @react-three/fiber, @react-three/drei, React 19, TypeScript (strict), Vite, Zustand. The model is a GLB from Blender, turned into a component with gltfjsx. Exact versions are pinned in `package.json`.

## Model pipeline

1. `tools/blender/nook.blend` is the source of truth; parts are built by headless scripts in `tools/blender/steps/` (`Blender -b`).
2. `contract_check.py` verifies names, transforms, origins, markers, materials and budgets against the model contract (SPEC.md section 5).
3. `export_glb.py` runs the check, then writes `public/models/nook.glb`.
4. `npm run gen:model` regenerates `src/nook/NookModel.generated.tsx` (never edit by hand).
5. `render_preview.py` writes Workbench previews for review.

## Audio credits

`public/audio/kitchen-loop.mp3` is mixed by `tools/audio/mix_loop.py` from two recordings on freesound.org, both Creative Commons 0:

- [KITCHEN_AMBIENCE_ROOMTONE_01](https://freesound.org/people/justingregoire/sounds/205165/) by justingregoire
- [SFX_BoilingWater_Loop](https://freesound.org/people/Euphrosyyn/sounds/370217/) by Euphrosyyn

## Not verified

Real phones and tablets (apart from the sun patch on one iPhone), desktop Firefox, the frame rate on real displays with the final build, a throttled CPU and a slow network. Also a real reduced-motion system setting, and on iOS the silent switch and a phone call interrupting the sound.

## Known console noise

The browser console shows `THREE.Clock: This module has been deprecated`. It comes from @react-three/fiber 9.8.2 itself and goes away with a later r3f update. The build also warns that the main chunk is over 500 kB (three and drei).

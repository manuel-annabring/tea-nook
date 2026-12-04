# Review: phase 5 (Extras: audio, camera intro, mobile, final release)

> Branch `phase/5-release` (base `98aa344`), written 2026-12-03. Slice 5.0 was collaborative, slices 5.1 to 5.5 ran autonomously. A fresh-context reviewer who did not write the code checked the phase at `f2b6055`. Evidence images and logs are local in `review/phase-5/` (git-ignored, named below, not committed).

**Verdict: ready for your review, no blockers. Check the sun patch on a real iPhone before releasing.** The reviewer found one should-fix item (a tap during the loader fade ended the intro before it was seen) and two wrong README sentences; all are fixed (D-214). Nothing is merged into `main` and nothing is deployed.

## Release (2026-12-04)

Manuel sees the window sun patch on a real iPhone (it is missing only in the iOS Simulator) and told Claude to merge into `main`. D-205 is accepted. The sections below describe the state before the release.

## 1. Try this

Production build on this branch, reachable from your phone in the same network:

```bash
npm run build
```

```bash
npm run preview -- --host
```

Open the printed address with `/tea-nook/` at the end (the "Network" one on the phone).

1. **Intro.** Reload and watch the zoom from the whole room to the mug. Reload again and press or scroll halfway: the camera stops where it is. Screenshots: `s5.2-landscape-intro-{start,mid,end}.jpg`, `s5.2-interrupted-by-press.jpg`.
2. **Sound** (only you can judge it). Switch "Sound" on: level, character, and whether you hear the loop seam (the loop is about 36 s). Then mute, change tabs, come back.
3. **Real iPhone.** Is there a window-shaped sun patch on the worktop in the morning? It is missing in the iOS Simulator (`s5.3-ios-2-mug-tap.png` against `s5.3-390-morning.jpg`). Check macOS Safari too (suspected, not tested). The live site (phase 4 build) can be used for the same check, because the shadow type is older than this phase.
4. **Phone.** Tap the mug and the bags, drag, pinch, both switches, also with the silent switch on and after leaving Safari. Judge the framing: the kettle handle is cut by about 23 px at the right edge (`s5.3-390-morning.jpg`).
5. **Framing on the laptop.** You cannot zoom closer than the end pose (D-190). Corner views: `s5.2-corners-landscape-morning.jpg`, `s5.2-corners-portrait-morning.jpg`.
6. **Frame rate** on your laptop with the production build (open since phase 4).

## 2. Decisions

All are `open` in `DECISIONS.md` unless noted.

**Foundation**

| ID | Decision |
|---|---|
| D-175, D-178 | Cut of phase 5; the default view focuses on the mug with an intro (accepted in 5.0) |
| D-192 | The camera has one owner: `CameraDirector` over a plain rig and pure maths; the intro clock is summed frame time after `sceneReady` |

**Easy to change, worth a look**

| ID | Decision |
|---|---|
| D-185 | Sound level 1.0 (as mixed), fade in 0.8 s, out 0.2 s |
| D-188 | Intro path: from the room marker to the mug target in one cubic ease |
| D-189, D-214 | Any press, wheel or key ends the intro and still does its normal job; ignored until the loader has faded out |
| D-190 | Closest distance = end distance (1.35 landscape, 1.7 portrait), farthest 3.2 and 4.6 |
| D-191 | Resize: an untouched camera follows the new format, a moved one keeps its pose |
| D-194 | Title on a pill, 22 px |
| D-196, D-197 | `low` tier on a coarse primary pointer: DPR 1.5, 130 motes, static shadow |
| D-198, D-199, D-200 | Own tap recogniser with enlarged hit areas; the finger pushes the steam, also while orbiting |
| D-201 | The page itself cannot scroll or zoom on phones |
| D-202, D-203 | iOS audio: "playback" audio session and a watchdog for stuck audio |
| D-205 | Shadow type left unchanged despite the simulator finding |
| D-206 | With reduced motion the time of day switches instantly |
| D-207, D-212 | Link preview image (morning) and README image (evening), both without overlay |
| D-210 | `CLAUDE.md` was left unedited by the slice; applied on your OK on 2026-12-03 |

The others (D-176, D-177, D-179 to D-184, D-186, D-187, D-193, D-195, D-204, D-208, D-209, D-211, D-213) are wiring, tooling, measurement method or choices you made in 5.0.

## 3. Acceptance

"Reviewer" is the fresh-context check at `f2b6055`.

| Slice | Criteria | Evidence | Reviewer |
|---|---|---|---|
| 5.1 Audio | base checks; no `AudioContext` before the first activation; real button with `aria-pressed`, silent within 0.3 s; pauses in a hidden tab; one local file under 500 KB, lazy, `BASE_URL`; source and license | `s5.1-evidence.txt`; D-183 | pass; hidden tab only with an overridden `visibilityState` |
| 5.2 Mug focus, intro | table values and blend with unit tests; intro after the loader; interrupt without a jump; reduced motion and dev URLs; limits without cutting into geometry; readability and title; resize | `s5.2-evidence.txt` | pass with caveats: interrupt during the fade (fixed, D-214); reduced motion with an overridden `matchMedia`; portrait cuts the kettle handle |
| 5.3 Mobile | 390 x 844 without overlap; "Tap" and hit areas (mug 126 x 115 px, bags 24 to 37 px wide); one quality flag; iOS Simulator; desktop unchanged (0 pixels differ) | `s5.3-evidence.txt` | pass with caveats: mug about 11 px left and 40 px below centre; sun patch missing in the simulator |
| 5.4 Release polish | favicon, description, Open Graph and Twitter tags, files under `/tea-nook/`; reduced motion switches instantly | `s5.4-evidence.txt`, `public/og-image.jpg` | pass with caveats: link preview untestable before a deploy; reduced motion with an override |
| 5.5 Final pass | base and contract checks, `dist` greps, console; budget table; README write-up with one image; this review | `s5.5-evidence.txt`, STATUS.md "Budget table (slice 5.5)" | pass with caveat: frame times come from the browser pane |

After the review fix (D-214): typecheck, lint, 158 tests and build pass, the `dist` greps print nothing. In the dev server a key press 0.1 s into the intro clock left it waiting, a press at 1.1 s interrupted it; console only the known lines (`review-fix-evidence.txt`).

Budgets (both formats, both presets): at most 44 draw calls (under 50), 19 materials (20), GLB 396 KB (3 MB), 7362 model triangles. Production JS 1284.9 kB, gzip 357 kB; the audio file (450 KB) is only fetched on the first Sound click.

## 4. History

| Commit | Content |
|---|---|
| `80aef2e`, `104fb6e`, `d07e131` | 5.0: spec, ambient loop, framing confirmed |
| `ce91e38` | 5.1: ambient audio and sound button |
| `195ef7d` | 5.2: mug focus and intro zoom |
| `cdef2d5` | 5.3: mobile touch, hit areas and quality tier |
| `ab3c66a` | 5.4: release polish |
| `f2b6055` | 5.5: final measurements and write-up |
| the commit that adds this file | 5.5: review fix (D-214) and review |

## 5. Open issues

**Needs your decision**

- **Sun patch on iOS** (D-205). Not caused by this phase as far as the evidence goes (same on the high tier; the old build was not run in the simulator). Reviewer's recommendation: check a real iPhone and macOS Safari before sharing the link. If it reproduces, look at the `PCFShadowMap` depth comparison first; the fallback is another shadow type on affected WebKit only.
- **Merge into `main`** (this deploys).

**Reviewer nits, not fixed**

- A finger held still on the mug changes the tea on release, however long it was held (`src/lib/touchGesture.ts`). A mouse click behaves the same.
- If `SHADOW.teaBagsCast` is ever switched on, the static shadow of the low tier will not follow the lifted bag (`src/nook/shadows.ts`).
- The enlarged touch rims of the two switches overlap by 2 px; "Sound" wins there.
- Suspected: cancelling the gesture events may also disable trackpad pinch in desktop Safari (`src/input/preventPageZoom.ts`).

**Not verified**

- Sound by ear (level, loop seam), the iOS silent switch, a phone call interruption (unit test only).
- Real phones and tablets, desktop Safari, Firefox.
- Frame rate on real displays, 4x CPU throttle, slow network.
- A real reduced-motion system setting, a real tab switch, the favicon in a real tab, the link preview on a real service.

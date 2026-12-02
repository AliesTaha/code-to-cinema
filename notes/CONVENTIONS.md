# Halden film: build conventions (every module follows these)

**What we are making.** A 2-3 minute dystopian short, rendered offline frame by frame from one three.js r170 world in headless Chrome on an Apple M4 Pro. The bar is the reference frames in `refs/` (False Earth astronaut frames, the boat/lantern artifact, the 1984 hall still). Bare primitives with stock materials are the failure to avoid: every surface needs believable material response, bevelled edges, wear, and to sit in light and haze.

## The engine (read `src/engine/engine.js`, `src/engine/filmlook.js`, `lab/enginetest/index.html`)

- One finished frame is the average of `spp` sub-frames. Each sub-frame uses a different lens-aperture point (true depth of field), a different instant inside the shutter (motion blur) and a different sub-pixel offset (antialiasing). Anything else you jitter per sub-frame converges too: jitter area-light positions for soft shadows, jitter ray-march offsets, rotate sample kernels.
- `engine.onFrame(t, ctx)` runs once per frame (heavy work: canvas textures). `engine.onSubframe(ts, ctx)` runs once per sub-frame and sets everything that moves, including the camera pose and `engine.lens`.
- `ctx.rand(dim)` gives a well-spread number in [0,1) for the current sub-frame. Dims 0-7 belong to the engine. Use the dims assigned to your module (below) so modules do not correlate.
- **Everything is a pure function of time.** A module's `update(t, ctx)` must produce the same state for the same `t` no matter what was rendered before: no `Math.random()`, no `Date`, no `clock.getDelta()`, no state integrated frame to frame. Use a seeded hash or PRNG created at build time.
- The scene is rendered into a linear HDR half-float target with a depth texture; tone mapping, bloom, halation, grain and the sRGB curve happen later in FilmLook. Never tone-map or gamma-encode in a material.
- `renderer.shadowMap.type` is `PCFShadowMap`; shadow maps hold RGBA-packed depth (`unpackRGBAToDepth`).

## World

- Units are metres. Y is up. The hall's long axis runs along -Z: a camera at the entrance looks towards -Z at the telescreen. The floor is y = 0.
- Light units are physical (three r155+): spot and point lights in candela with inverse-square decay. Typical values here: desk practicals 30-300 cd, pendant lamps 300-3000 cd, searchlight shafts as directional lights of 2-20 lux-ish. Emissive surfaces are HDR: CRT text 3-10, LED eyes 4-20, lamp bulbs 30-300. FilmLook exposure is 0 EV by default; the hall is a low-key night interior.
- Palette: steel blue (cold moon and searchlight haze) and amber/brown (tungsten practicals, phosphor) on black. Identity colours: GLM 5.4 blue `#3aa0ff`, GLM 5.3 tan `#e0a070`, Kimi mint `#7de0b0`, DeepSeek violet `#a58bff`. No red.

## Code

- ES modules, `import * as THREE from 'three'` and `three/addons/...` through the page's import map. No bundler, no other dependencies unless you add them to `package.json` and say so.
- Prefer `MeshStandardMaterial` / `MeshPhysicalMaterial` patched with `onBeforeCompile` (keeps lights, shadows and the environment) over a hand-rolled lighting shader. Use `ShaderMaterial` for unlit or emissive effects.
- Every file starts with a comment block: what it is, its API with a usage example, the units of each parameter. Keep code compact and readable; comment only what is not obvious.
- `ctx.rand` dims by module: volumetric 8-11, floor 12-13, atmosphere particles 14-15, android 16-19, CRT 20-23, hall lights 24-39, desk props 40-47, film 48-63.
- Budget: the complete scene should render one 1920x1080 sub-frame in about 25 ms or less, so a 48-sample frame takes about a second.

## Checking your own work

- Every module has a demo page `lab/<name>/index.html` built on `Engine` (copy the pattern in `lab/enginetest/index.html`).
- Render stills through the harness from the project root and look at them with the Read tool:
  `node tools/render.mjs still --page lab/<name>/index.html --t 2 --spp 32 --w 1280 --h 720 --out lab/<name>/stills/r01.png`
  (add `--q "key=value&..."` for page options; console output and shader errors are echoed).
- Work in rounds: render, look, compare with the `refs/` frames, write down the three worst things you see, fix them, render again. Keep each round's still (`r01.png`, `r02.png`, ...). Do at least the number of rounds your task asks for and stop only when you would be content to see the image in a film.
- Rules: write only in the folders your task names; never delete or overwrite other people's files; no git commits; nothing kept in /tmp; download only from the sources your task names; never run downloaded code; no AI image generation.

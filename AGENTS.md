# ThreeJSIceStack Repository Instructions

## Scope

ThreeJSIceStack is a single static page, `index.html`, plus eight files in `textures/` (one HDR light, one surroundings photo and six texture maps), with no build step. Its runtime is three.js r170 (with `RoundedBoxGeometry`) and cannon-es 0.20.0, both ES modules from jsDelivr through an import map pinned to exact versions, plus Google Fonts. Do not add a framework, bundler, backend or analytics unless the project owner explicitly asks.

## Behavior contracts

- Cubes fall, settle on the floor and stay inside the four wall planes. None may end up outside or below the floor.
- Each cube melts over 45 to 75 seconds. Its physics box is refitted as it shrinks and the body is woken, so it never hovers.
- A puddle grows under each resting cube and dries up after the cube is gone. It never hangs off the worktop: the cubes are penned in at `HALF_X` 3.0 / `HALF_Z` 1.9 while the top reaches 3.5 × 2.1, and a full-grown puddle reaches 0.810 from its centre, so four clipping planes in `PUDDLE_CLIP` cut it at the edge (`EDGE_R` inside the fillet). They need `renderer.localClippingEnabled = true`, and they must stay **below** the `controls` marker — `physics-check.mjs` runs everything between the `ice` and `controls` markers on its own, where `TOP_W` does not exist.
- The island base's tiles are their real size on every face. Each `BoxGeometry` face has its own 0..1 UV, so one repeat for the whole mesh squeezed the ends by 1.78×; the base takes a six-material array in face order `+x, -x, +y, -y, +z, -z`.
- The worktop does the same. `RoundedBoxGeometry` **does** carry six groups, one per face, 486 vertices each, and every triangle in a group shares one dominant normal axis — an earlier note here said it carries none, which was wrong and unchecked. Its edges were the worst case in the scene: one plank repeat covered 0.23 units up the 0.186-tall edge instead of 5.1, a 22.58× squeeze. The end and side materials are built by `edgeMat(faceSpan(topGeo, i))`; the top and bottom keep `butcherMat` and its nominal `TOP_W × TOP_D` repeat, because that face is the approved look. `faceSpan` **measures** the UV-to-world scale off the geometry rather than using `TOP_W`/`TOP_T`/`TOP_D`, because the fillet shrinks each face's span by a different amount (7 × 0.22 × 4.2 spans 6.538 × 0.186 × 3.915).
- Stools use the plank photo maps with a warm tint, not a flat colour, at their own repeat: the worktop's 5.1 units per repeat would put a thirtieth of a plank on a seat.
- Cubes are about 0.28 across, roughly 26 to the island's width. The owner found 0.62 far too big for the counter. At most 70 cubes; the oldest is removed first.
- Everything behind the ice stays opaque, because three.js's transmission pass only sees opaque objects.
- The light is Poly Haven's Brown Photostudio 04 HDRI (CC0), stored as base64 text in `textures/brown_photostudio_04_1k.hdr.b64.txt`. The page fetches it, decodes it to bytes and loads it with `RGBELoader` from a blob URL into `scene.environment`. No `RoomEnvironment`.
- The visible room is `textures/brown_photostudio_04_4k.jpg` (at most 4096 × 2048) on a `GroundedSkybox` whose floor is the kitchen floor; a `ShadowMaterial` plane on it takes the shadows. The shadow light points from the window, the HDR's brightest patch (`WINDOW_AZ`).
- Worktop: Poly Haven Plank Flooring 04 (`plank_flooring_04_diff_2k.jpg`, `_nor_gl_1k.jpg`, `_rough_1k.jpg`). Base: Poly Haven Long White Tiles (same three names). They load from `textures/` by relative path; keep them next to `index.html`. No canvas-painted surface where a photo texture exists.
- The ice shadow is pale because of `shadow.intensity` (0.45). Its softness comes from `PCFSoftShadowMap`'s own fixed one-texel kernel; do not set `shadow.radius`, which r170 ignores under that filter. Widening the shadows means changing `shadowMap.type` and the approved look.
- The sun carries both shadow offsets: `shadow.bias = -0.0004` (a depth offset) and `shadow.normalBias = 0.0225` (a world-space offset along the surface normal, which is what slope-dependent acne needs). `normalBias` is tied to the shadow map, not chosen by eye: it is the camera's world texel size (18 / 2048 = 0.0087891) times 2.56, the ratio the sibling repo ThreeJSIceBreak already ships (0.02 on a 16-unit camera at 2048). Change `mapSize` or the camera extents and the bias must be rescaled with them; `checks/shadow-check.mjs` re-derives it from the page and fails if it is not.
- `prefers-reduced-motion` stops the camera drift.
- When WebGL is unavailable, the page shows the `#nogl` message instead of a blank screen.
- This is one of six ThreeJS glass pieces. Keep its bright kitchen distinct from the others. On 2026-11-10 the owner sent two reference kitchen photos (cream/white, light oak floor, window daylight, a butcher-block island in one and a black marble island with white tile base and oak stools in the other); the scene follows them. Earlier the owner rejected pale tiles under the ice (they blended with it), a table showing grey floor, a dark teal-tile room ("ugly room setup") and a wood-only product shot. On 2026-11-11 the owner asked for a wooden top where the ice is clearly visible: the island top is walnut butcher block, and the ice has an icy-blue tint so it stands out on the wood. Keep that contrast if either changes. The whole play area must fit on screen, and no empty background may show. Puddles stay irregular spills, never perfect circles.

## Verification

Syntax-check the module script before committing:

```sh
awk '/<script type="module">/{f=1;next}/<\/script>/{f=0}f' index.html > /tmp/icestack-check.mjs && node --check /tmp/icestack-check.mjs
```

The Node checks in `checks/` need three.js r170 (with `RGBELoader` and `RoundedBoxGeometry`) and cannon-es 0.20.0 in `checks/vendor/` (ignored by Git). From `checks/`, fetch them once:

```sh
mkdir -p vendor
curl -sSfL https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js -o vendor/three.module.js
curl -sSfL https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/RGBELoader.js | sed "s#from 'three'#from './three.module.js'#" > vendor/RGBELoader.js
curl -sSfL https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/geometries/RoundedBoxGeometry.js | sed "s#from 'three'#from './three.module.js'#" > vendor/RoundedBoxGeometry.js
curl -sSfL https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js -o vendor/cannon-es.js
```

Then run each check and its control from `checks/`. Each check reads `../index.html` or `../textures/`:

```sh
node physics-check.mjs              # exit 0: free fall matches g t² / 2; 18 cubes come to rest on the island, three seeds
node physics-check.mjs --control    # exit 1: gravity halved in the page code must fail
node hdr-check.mjs                  # exit 0: the HDR text decodes to a 2:1 image; prints the direction of its brightest pixels (the window)
node hdr-check.mjs --control        # exit 1: the same bytes without the Radiance header must fail
node puddle-check.mjs               # exit 0: a full-grown puddle reaches 0.810; the clipping planes keep all of it on the worktop
node puddle-check.mjs --control     # exit 1: no clipping planes, so 0.426 of puddle hangs off the edge
node tile-check.mjs                 # exit 0: one tile repeat covers 3.26 units on all six faces of the base, and one plank repeat 5.1 units on all four worktop edges
node tile-check.mjs --control       # exit 1: the old single repeat squeezes the base's end faces 1.78x
node tile-check.mjs --control-top   # exit 1: one material for the whole worktop squeezes its edges 22.58x
node shadow-check.mjs               # exit 0: normalBias is 0.0225 = the shadow map's own 0.0087891-unit world texel x the sibling page's proven 2.56; bias, the square camera and PCFSoftShadowMap are all still in place
node shadow-check.mjs --control     # exit 1: the same page with the normalBias line removed must fail
```

`physics-check.mjs` cuts the page's own code from "ice: rounded cubes" up to "controls" and runs it with a seeded random and a stub scene, so keep those two section comments. `hdr-check.mjs` also takes the text path and the original Poly Haven `.hdr` to confirm they match byte for byte.

A shader error only appears in the browser console, so serve the folder (`python3 -m http.server -b 127.0.0.1`) and ask the owner to confirm the render. The bind address is not optional: `http.server` listens on every interface by default and serves dot-directories, so without it anyone on the same network can read the whole repository folder, generated local state and caches included. Do not use browser automation, screenshots, recordings or traces unless the project owner explicitly authorizes that exact action in the current request.

## Repository safety

- Use `SUDARSHANCHAUDHARI <sunny.sudarshan@gmail.com>` for Git operations.
- Stage files explicitly; do not use `git add .`.
- Never commit `.env*`, credentials, private keys, host-local state, or generated caches.
- This repository is **public**: the project owner approved public visibility on 2026-12-04. Everything committed here is world-readable, so never add anything that should not be.
- Do not add GitHub Actions workflows.

## Open code-review findings (2026-11-12)

Found by reading the code on 2026-11-12. An item marked fixed has been confirmed in the code and, where stated, by a check in `checks/`. No check rasterises anything, so how the page looks still has to be confirmed on screen. "Verified" means checked in the code and r170 source; the rest are reviewer findings or suspicions.

- ~~Flicker (verified cause): `world.fixedStep(1/60, 5)` with raw `body.position`, so falling cubes stutter on 120/144 Hz screens. Use `interpolatedPosition`/`interpolatedQuaternion`.~~ **Fixed 2026-12-04.** The draw loop reads `interpolatedPosition`/`interpolatedQuaternion`, and `dropCube` seeds both (plus `previousPosition`/`previousQuaternion`) from the drop position, because cannon-es only fills the interpolated transform in on a step and a new cube would otherwise be drawn at the world origin for one frame.
- Flicker (suspicion), half fixed: ~~possible shadow acne (no `normalBias`)~~ **Fixed 2026-12-04.** `sun.shadow.normalBias = 0.0225` now sits next to the existing `bias = -0.0004`; the depth bias was kept, because the two correct different errors. `bias` is a flat depth offset and cannot track a slope-dependent error, where a lit face at an angle spans more than one shadow texel and part of that texel's single depth sample falls behind the surface; `normalBias` offsets the shadow lookup along the surface normal in **world** units, so the right value scales with the world size of a shadow texel. Derived, not tuned by eye: the sibling repo ThreeJSIceBreak already ships a working `sun.shadow.normalBias = 0.02` on a 16-unit shadow camera at 2048, i.e. 0.0078125 units per texel, i.e. **2.56 texels**. This page's camera is 18 units (-9..9) at the same 2048, so one texel is 18 / 2048 = 0.0087891 units and the same proven ratio is 0.0087891 × 2.56 = **0.0225**. The only quantity rescaled is the world texel size, the only one that differs between the pages. 2.56 texels is above the √2 a bare 45° slope error needs, which is right here: both pages render with `PCFSoftShadowMap`, whose kernel samples a one-texel neighbourhood and so widens the effective footprint past the single texel the geometric bound assumes. `checks/shadow-check.mjs` parses `mapSize`, the camera extents and `normalBias` out of the page and re-derives the number, with `--control`. **Not seen rendered** — the check is numeric only, and nothing in this fix was confirmed in a browser.
  - **Still open, not reproduced (measured 2026-12-23):** the `wakeUp()` half, that the melt refit's `c.body.wakeUp()` may keep stacked cubes jittering. The page's own ice physics and melt loop were run in Node (18 cubes, two drop patterns, five seeds each, 6 s to settle then 20 s measured). **`wakeUp()` is not a cause:** removing it from the refit gave bit-identical motion in all ten runs, because no cube ever falls asleep while melting (each 0.5 s refit leaves it a tiny gap to fall through, faster than `sleepSpeedLimit`). Back-and-forth movement larger than about half a screen pixel showed up at most twice per 20 s run; cubes resting flat moved at most about 0.003 units a frame, and stacks up to 0.03 as they slid and toppled while the cubes under them shrank. So nothing was changed. The measurement is of positions only; whether a stack looks still has to be watched in a browser.
- ~~Medium: puddles under cubes resting against the walls hang past the worktop edge.~~ **Fixed 2026-12-04.** Measured, not assumed: a full-grown puddle reaches 0.810 from its centre, and a cube against a wall rests at x 2.839 / z 1.739, so the water passed the worktop by 0.149 on x and **0.449 on z**. Four clipping planes cut it at the edge. Covered by `checks/puddle-check.mjs`, with `--control`.
- Low: tiles squeezed on the base end face ~~and worktop edges~~; ~~stools are flat colour, not photo wood~~; free-fall check passes with 0.0009 m to spare. **Base end faces fixed 2026-12-04** — a six-material array, one repeat per face; the control reproduces the finding's squeeze exactly at 1.78×, and the fix measures 0.00% error on all six faces (`checks/tile-check.mjs`). **Stools fixed 2026-12-04** — plank photo maps at a stool-scale repeat with a warm tint. **Worktop edges fixed 2026-12-04, and the earlier verdict here was wrong.** This said they "cannot be fixed this way: `RoundedBoxGeometry` carries no groups" — it carries six, one per face, 486 vertices each, verified against r170 rather than assumed. The edges were the worst squeeze in the scene at **22.58×** (one plank repeat covering 0.23 units up a 0.186-tall edge instead of 5.1); they now take their own materials from measured face spans, at 0.00% error, with the approved top untouched. `checks/tile-check.mjs` asserts the group-to-axis mapping and the density, with `--control-top`. **The 0.0009 m free-fall margin is untouched** — that is a tolerance in `physics-check.mjs`, not a defect in the page.
- ~~Low (verified): `shadow.radius` does nothing with `PCFSoftShadowMap` in r170; the soft branch never reads `shadowRadius`.~~ **Fixed 2026-12-04.** Confirmed in the r170 shader: `getShadow`'s `SHADOWMAP_TYPE_PCF_SOFT` branch uses a bare `texelSize` and never reads `shadowRadius`, which appears only in the `SHADOWMAP_TYPE_PCF` branch. The dead line was deleted and a comment left in its place. `shadow.intensity`, next to it, is a separate uniform and does work.
- ~~Low: `RGBELoader().load` has no onError, so a failed HDR shows no message and the blob URL is never revoked.~~ **Fixed 2026-12-04.** `load` has an onError that revokes the blob URL and logs; the surrounding `fetch().catch` cannot see a loader failure.

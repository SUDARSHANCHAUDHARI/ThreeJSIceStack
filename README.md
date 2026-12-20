# ThreeJSIceStack

**Live demo:** https://icestack-three.sudarshantechlabs.com

![License: MIT](https://img.shields.io/badge/license-MIT-green) ![three.js r170](https://img.shields.io/badge/three.js-r170-black) ![cannon-es 0.20.0](https://img.shields.io/badge/cannon--es-0.20.0-lightblue) ![WebGL](https://img.shields.io/badge/platform-WebGL-blue)

> Frosted ice cubes that drop, tumble and stack with real physics, then slowly melt into puddles, rendered live with three.js.

ThreeJSIceStack is a single-page WebGL piece. Rounded cubes of frosted ice fall onto a walnut butcher-block kitchen island in a bright photographed loft kitchen, collide and pile up, and shrink as they melt, leaving irregular spills that dry up. Click anywhere to drop another cube.

## Screenshots

![ThreeJSIceStack screenshot 1](screenshots/screenshot-1.jpg)
![ThreeJSIceStack screenshot 2](screenshots/screenshot-2.jpg)
![ThreeJSIceStack screenshot 3](screenshots/screenshot-3.jpg)
![ThreeJSIceStack screenshot 4](screenshots/screenshot-4.jpg)
![ThreeJSIceStack screenshot 5](screenshots/screenshot-5.jpg)

## Overview

Part of the ThreeJS series of glass studies (GlassGarden, TorusDrift, LiquidGlass, PrismSplit, IceStack, PaperLens). IceStack is the cold, physical one: frosted transmission glass with a generated frost normal map, driven by a rigid-body simulation.

## Features

- Rounded ice cubes: transmission, IOR 1.31, a pale blue body tint, a clear coat, and a frost normal map generated in the page.
- Real rigid-body physics with cannon-es: slippery ice-on-ice and ice-on-wood contacts, and invisible walls that keep the cubes in view.
- Melting: each cube shrinks over 45 to 75 seconds, and its physics box is refitted as it shrinks. A clear puddle spreads under it, then dries up after it is gone.
- A real photographed room: a bright white loft with a kitchen corner and a big window (Poly Haven's Brown Photostudio 04). Its HDR photo lights the scene and fills every reflection in the ice, water and wood, and a 4k photo of the same room surrounds the island, its floor laid flat under it.
- A kitchen island in photo-scanned materials: an oiled walnut butcher-block top of narrow strips (Poly Haven Plank Flooring 04; warm, mid-dark wood, so the blue-tinted ice stands out on it), a base of tall white tiles in vertical stacks (Poly Haven Long White Tiles), and three light oak stools. The window's daylight casts the shadows from the right. On narrow screens the camera pulls back so the whole island still fits.
- Natural spills: every puddle has its own irregular outline and a few stray droplets, and the water darkens the wood under it.
- Click to drop a cube where you point. **Drop 8**, **Shake** and **Clear** buttons. 18 cubes fall when the page opens; up to 70 at once, and the oldest goes first.
- A live count of cubes and puddles.
- Reduced-motion support: with `prefers-reduced-motion`, the slow camera drift stops.
- A plain message instead of a blank screen when WebGL is not available.

## Usage

Open the page through any static file server, not from the file system: it fetches its HDR light, the room photo and the textures from the `textures/` folder:

```sh
git clone https://github.com/SUDARSHANCHAUDHARI/ThreeJSIceStack.git
cd ThreeJSIceStack
python3 -m http.server 8080
# open http://localhost:8080
```

Requirements: a current browser with WebGL 2 and an internet connection. three.js, cannon-es and the font load from a CDN.

## How It Works

- **Physics.** A cannon-es `World` with a floor plane and four wall planes. Each cube is a `CANNON.Box` whose half-extents are refitted twice a second as it melts, then woken up so it settles instead of hovering.
- **Ice.** `MeshPhysicalMaterial` with `transmission`, `thickness`, `ior`, `attenuationColor`, `clearcoat` and a normal map built from layered value noise.
- **Light and surroundings.** `textures/brown_photostudio_04_1k.hdr.b64.txt` is a 1k Radiance HDR stored as base64 text. The page fetches it, turns it back into bytes, and hands it to `RGBELoader` through a blob URL; it becomes `scene.environment`. The visible room is `brown_photostudio_04_4k.jpg` on a `GroundedSkybox`, so its floor lies flat at the island's feet, and a `ShadowMaterial` plane on that floor catches the island's and stools' shadows. The shadow light points from the window, the photo's brightest patch (azimuth 29°), at 33° up.
- **Surfaces.** Colour (2k), normal and roughness (1k) photo maps on the worktop and base, repeated to real size: 2 m per repeat for the walnut, turned so its strips run along the island, and 1.27 m for the tiles.
- **Water.** Each spill is a `ShapeGeometry` whose outline is a circle bent by five random harmonics, plus two to four stray droplets. It is clear physical glass with a slight brown tint, grows under each resting cube, and shrinks after the cube melts.

## References

- three.js example: [Rapier instancing](https://threejs.org/examples/#physics_rapier_instancing)
- three.js example: [Rapier basic](https://threejs.org/examples/#physics_rapier_basic)
- [cannon-es](https://github.com/pmndrs/cannon-es), the physics engine used here

## Tech Stack

- [three.js](https://threejs.org/) r170 with `RoundedBoxGeometry`, `GroundedSkybox` and `RGBELoader`, loaded as ES modules from jsDelivr through an import map
- [cannon-es](https://github.com/pmndrs/cannon-es) 0.20.0 from jsDelivr
- HTML and CSS, no framework and no build step
- Font: Sora from Google Fonts
- From [Poly Haven](https://polyhaven.com/) (CC0): the [Brown Photostudio 04](https://polyhaven.com/a/brown_photostudio_04) HDRI (1k HDR for the light, 4k JPG for the surroundings), and [Plank Flooring 04](https://polyhaven.com/a/plank_flooring_04) and [Long White Tiles](https://polyhaven.com/a/long_white_tiles) colour (2k), normal and roughness (1k) maps

## Deployment

Served by the shared **threejs-sites** Cloudflare Worker at
**https://icestack-three.sudarshantechlabs.com**. A push to `main` does not deploy: after a change, redeploy from the `stl-edge` repo.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | (empty, there is no build) |
| Build output directory | `/` |

`_headers` adds the security headers. There is no `_redirects`: it is one page with no routes.

**Visit counter.** `functions/api/visits.js` is a Cloudflare Pages Function at `/api/visits` (GET reads, POST adds one). The page counts one visit per browser per day and shows the total in the bottom-right corner. The count is stored in the shared D1 database `sudarshantechlabs-visits`, bound to the Pages project as `DB`, in the row `icestack`; the table creates itself. Without the binding, or on a local server, the counter simply stays hidden.

## License

MIT © 2026 Sudarshan Kishor Chaudhari (SudarshanTechLabs) — see [LICENSE](LICENSE). The photos and textures in `textures/` come from Poly Haven and are CC0 (public domain).

---

## About

I'm Sudarshan Kishor Chaudhari, a Senior Quality Engineer, Test Automation specialist, and AI systems builder based in Bangkok, Thailand.

I have 13+ years of experience in software quality engineering, working across SaaS, fintech, gaming, web, mobile, cloud, and digital signage platforms. My background combines hands-on test automation with QA leadership, test strategy, CI/CD, release quality, production investigation, and cross-platform validation.

Alongside my professional QA career, I run [SudarshanTechLabs](https://sudarshantechlabs.com/), my independent engineering and product lab where I design, build, test, and ship software across Android, web, AI, cybersecurity, developer tooling, and cross-platform applications.

### What I work on

- ⚙️ **Quality Engineering & Test Automation** — Playwright, Selenium, Cypress, Appium, API testing, automation frameworks, end-to-end testing, CI/CD, release gates, GitHub Actions, risk-based testing, and production validation
- 🤖 **AI Systems & Automation** — AI agents, multi-agent orchestration, MCP servers, AI-assisted QA, prompt tooling, developer workflows, automation systems, and Claude Code plugins
- 📱 **Mobile & Cross-Platform Applications** — Android applications built with Kotlin and Jetpack Compose, Google Play releases, automated build and publishing pipelines, and cross-platform development spanning iOS, web, Windows, and macOS
- 🌐 **Web Applications & Platforms** — Full-stack applications using Next.js, TypeScript, Firebase, Cloudflare, REST APIs, and modern web infrastructure
- 🛠️ **Developer Tooling & CLI Engineering** — Rust, Python, TypeScript, CLI utilities, multi-repository tooling, build automation, release tooling, and engineering productivity systems
- 🛡️ **Cybersecurity & Observability** — Threat detection, log analysis, security auditing, vulnerability assessment, monitoring, and security-focused developer tools
- 📺 **Digital Signage & Device Platforms** — Content validation, playback testing, device compatibility, production investigation, monitoring, and QA across diverse hardware and operating-system environments

My work sits at the intersection of quality engineering, automation, AI, and software development. I approach products with a QA mindset from the beginning: understanding failure modes, designing for testability, automating repetitive work, and building release confidence into the engineering process.

Through SudarshanTechLabs, I also build products and tools from idea to production, covering architecture, development, testing, CI/CD, release automation, monitoring, and ongoing maintenance.

🌐 [sudarshantechlabs.com](https://sudarshantechlabs.com/) · 💼 [LinkedIn](https://linkedin.com/in/sudarshan-chaudhari) · 🐙 [GitHub](https://github.com/SUDARSHANCHAUDHARI) · ✉️ [sunny.sudarshan@gmail.com](mailto:sunny.sudarshan@gmail.com)

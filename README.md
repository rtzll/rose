# Rose

[![A red ASCII rose opens. A thorn and leaf fall, petal 28 stretches and bursts, and seven quick clicks send droplets across the bloom. Petal 31 grows in its place.](docs/demo.gif)](docs/demo.mp4)

**An ASCII rose with a heartbeat, grown in [Blood](https://blood-lang.org/) and compiled to WebAssembly.**

[Play Rose](https://rose.christianrotzoll.com/) · [Watch with sound · 13 seconds](docs/demo.mp4) · [Run locally](#run-locally) · [Read the Blood source](rose.blood) · [Benchmarks](docs/benchmark.md)

Press **S** and watch the bloom contract with the heartbeat. Pull a petal slowly until you hear the pitch rise, then let go. Click a few more and the rose folds inward. As the petals grow back, they play a little melody.

Blood grows the petals in 3D, draws each character and synthesizes the sound as you play. A small JavaScript bridge connects the result to Canvas, Web Audio and browser events.

## Play

| Gesture | What happens |
| --- | --- |
| Brush across the bloom | Nearby petals curl inward. A faint trail of characters fades behind the cursor. |
| Hover | The part lifts immediately. Linger for 180 ms to see its number fade in. |
| Press and drag | The cursor stretches in the direction of the pull. The petal resists and brightens near its base. |
| Click or tap a petal | Burst it into a spray of red characters. Flick to steer the spray. |
| Click or tap a leaf or thorn | Hear a rustle or a snap as it falls. Flick to throw it farther. |
| Scroll or pinch | Zoom in to see individual characters. Press **0** to reset the zoom. |
| **S** | Toggle the heartbeat, petal splatter and chimes. Sound starts off. |
| **R** | Watch the whole plant grow from the first shoot. |
| **N** | Grow a different rose. |
| **Space** | Pluck near the pointer, or near the center if the pointer is away. |

The default seed is `B10D`. Append `?seed=FF35` to the URL to try another. A new plant starts with 30 petals, five leaves and five thorns. Each part grows back after a few seconds with the next number in its own sequence. In the demo, petal 28 gives way to petal 31.

Rose opens as a bud. With reduced motion enabled it starts in full bloom and skips the spray, recoil and label fade. The heartbeat is simulated locally without sensors.

## Run locally

The [compiled WebAssembly module](rose.wasm) is included. With Node.js installed (see [tested version](.node-version)), run this from the project directory.

```sh
node pack.mjs
```

Open `dist/index.html` directly for offline play. For browsers without `DecompressionStream`, run `python3 -m http.server 8000 --directory dist` and open [localhost:8000](http://localhost:8000/) to load the separate Wasm file.

### Change the flower

Use [Blood](https://github.com/anomalyco/blood) 0.0.28. On macOS, keep Apple Clang first on `PATH` for native tests. Only `./build.sh` needs LLVM and LLD 22 on `PATH`; on Apple Silicon it finds Homebrew’s installations automatically.

After editing the Blood sources, run these commands from the project directory:

```sh
blood pkg fetch
blood test
./build.sh
node test.mjs
```

The build targets `wasm32-unknown-unknown`, replaces `rose.wasm` and rebuilds the page.

## How it grows

**From bud to bloom.** Blood spaces 30 curved petals around the stem at the golden angle. The inner petals wrap tightly around the center while the outer edges roll back as the bud opens.

**From geometry to characters.** Blood projects each triangle onto a 224 × 180 grid. The closest surface wins each cell. Its direction, folds, edges and lighting determine the character and color. The renderer copies that character into the framebuffer only when the cell changes.

**From click to splatter.** Each cell remembers which part you touched. A petal sends 216 droplets out in 24 jets from the point of contact and along its exposed surface. Larger drops can split in flight or cling to nearby petals and trickle down.

**From pluck to recoil.** The point of contact and the direction of your flick steer the stem. Leaves trail behind it, and nearby petals spring away from the gap. A replacement grows just past full size before settling into place.

**From pulse to sound.** One clock drives the heartbeat, the two spikes on the trace and a small contraction that sends red light across the bloom. Plucking quickens the beat. Leave the rose alone and it settles into a slower rhythm. Only the chimes echo.

### Inside the player

| File | Work it does |
| --- | --- |
| [layout.blood](layout.blood) | Shared buffer offsets, grid constants, math helpers and domain enums. |
| [ffi.blood](ffi.blood) | Freestanding WebAssembly exports with slice-length guards. |
| [rose.blood](rose.blood) | Grows the meshes, resolves visibility, simulates droplets and assigns new numbers. |
| [motion.blood](motion.blood) | Keeps the beat and handles recoil, proximity and brush marks. |
| [droplets.blood](droplets.blood) | Splits droplets, catches them on petals and draws the mist and drips. |
| [player.blood](player.blood) | Picks the visible part under the pointer, times the hover labels and handles flicks, pinch zoom and the animation clock. |
| [pixels.blood](pixels.blood) | Builds a bitmap typeface and its nine palettes, updates changed tiles in a 1792 × 1800 RGBA buffer and computes the pulse trace and particle trails. |
| [sound.blood](sound.blood) | Synthesizes the heartbeat, material sounds and chimes, and chooses stereo positions and regrowth notes. |
| [garden.js](garden.js) | Connects browser events to WebAssembly, presents the framebuffer and overlays in Canvas, and plays cached samples through Web Audio with a feedback delay. |

The browser handles text smoothing and compositing, including the soft glow. The Wasm module runs without host imports. You can generate the flower, individual pixels and audio samples directly in Node.js.

## Test

```sh
blood pkg fetch
blood check
blood lint --dead
blood test
blood test --guard
```

```sh
bun install --frozen-lockfile
bun run test
bun run build:production
bunx playwright install --only-shell chromium webkit
bun run test:browser
```

Native Blood tests ([rose_tests.blood](rose_tests.blood), [sound_tests.blood](sound_tests.blood), [pixels_tests.blood](pixels_tests.blood) and [player_tests.blood](player_tests.blood)) verify math/RNG properties, grid determinism, dirty-rect rendering, PCM bounds, stateful interaction invariants with `verify`, and zero-allocation hot paths with `@budget(max_heap_allocs: 0)`. [Module tests](test.mjs) check the compiled WebAssembly ABI, growth, picking, droplet origins, simultaneous bursts, falling leaves and thorns, regrowth, numbering, framebuffer redraws, pinch zoom and PCM output at three sample rates. [Browser tests](scripts/browser.mjs) check the built page, audio, touch input and social cards. The [GitHub Actions workflow](.github/workflows/test.yml) runs all Blood and browser checks without publishing.

## Benchmark

The complete production page is **about 33 KB** with Zstandard compression. [See frame times, heartbeat timing and download sizes from earlier builds](docs/benchmark.md).

## Capture the artwork

After building the page and installing Chromium, run `bun run cards` to redraw the [Open Graph](public/og.png) and [X](public/og-x.png) images. The cards use the browser's local Baskerville and Menlo fonts with system fallbacks. Rebuild the page to copy them into `dist/`.

Run `bun run demo` with FFmpeg on PATH to render [the MP4](docs/demo.mp4) and its [GIF preview](docs/demo.gif). The recorder drives the live player frame by frame and renders its stereo audio on the same clock. Larger labels and a small ring mark each release.

## Cloudflare

[Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) watches `main`. On each push it runs `bun run test && bun run build:production`, then `bun run deploy` publishes `dist/` to [rose.christianrotzoll.com](https://rose.christianrotzoll.com/).

The production origin defaults to `https://rose.christianrotzoll.com/`. For a fork, set `SITE_URL` when building, change the name and domain in [cloudflare.config.ts](cloudflare.config.ts), and update the live link above.

Check the package locally without publishing it.

```sh
bun run build:production
bun run deploy --dry-run
```

## License

[MIT](LICENSE) © 2026 Christian Rotzoll. See [third-party notices](public/THIRD_PARTY_NOTICES.txt) for the Blood runtime.

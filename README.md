# Rose

**An ASCII rose with a heartbeat, grown in [Blood](https://blood-lang.org/) and compiled to WebAssembly.**

Turn on sound and pluck a petal. It bursts into 216 droplets and the heartbeat quickens. Watch the gap for a few seconds. A new petal grows there with a number of its own.

[![A thorn and a leaf tumble off a red ASCII rose. One petal bursts, then seven more in quick succession. The pulse hits 102 BPM and petal 31 grows in place of petal 28.](docs/demo.gif)](docs/demo.mp4)

[Play Rose](https://rose.christianrotzoll.com/) · [Watch with sound · 10 seconds](docs/demo.mp4) · [Run locally](#run-locally) · [Read the Blood source](rose.blood) · [See the benchmarks](docs/benchmark.md)

Blood grows the petals in 3D, draws the flower pixel by pixel and synthesizes the sound as you play. The browser runs it all from one self-contained HTML file. The JavaScript bridge handles browser events, Canvas presentation and Web Audio playback.

## Play

| Gesture | What happens |
| --- | --- |
| Hover | Lift a petal, leaf or thorn and see its number. |
| Click or tap a petal | Burst it into a spray of red characters. Flick to steer the spray. |
| Click or tap a leaf or thorn | Watch it tumble away. Flick to throw it farther. |
| Scroll or pinch | Zoom in to see individual characters. Press **0** to reset the zoom. |
| **S** | Toggle the heartbeat, petal splatter and chimes. Sound starts off. |
| **R** | Watch the whole plant grow from the first shoot. |
| **N** | Grow a different rose. |
| **Space** | Pluck near the pointer, or near the center if the pointer is away. |

The default seed is `B10D`. Append `?seed=FF35` to the URL to try another. A new plant starts with 30 petals, five leaves and five thorns. Each part grows back after a few seconds with the next number in its own sequence. In the demo, petal 28 gives way to petal 31.

Rose opens as a bud. With reduced motion enabled it opens in full bloom and skips the spray. The pulse is simulated. The app runs locally in the browser and uses no sensors or network services.

## Run locally

The [compiled WebAssembly module](rose.wasm) is included. With Node.js installed (see [tested version](.node-version)), run this from the project directory.

```sh
node pack.mjs
```

Open `dist/index.html` in a browser. The file embeds the program and character set, so you can also copy it elsewhere and open it offline.

### Change the flower

Edit the Blood sources below, then run the following from the project directory with [Blood](https://github.com/anomalyco/blood) 0.0.19, LLVM and LLD 22 on your PATH.

```sh
./build.sh
node test.mjs
```

This compiles for `wasm32-unknown-unknown`, replaces `rose.wasm` and rebuilds the page. The build script also checks the Homebrew locations for LLVM and LLD 22 on Apple Silicon.

## How it grows

**From bud to bloom.** Blood spaces 30 curved petals around the stem at the golden angle. The inner petals wrap tightly around the center while the outer edges roll back as the bud opens.

**From geometry to characters.** Blood projects each triangle onto a 224 × 180 grid. The closest surface wins each cell. Its direction, folds, edges and lighting determine the character and color. The renderer copies that character into the framebuffer only when the cell changes.

**From click to splatter.** Each cell remembers which part you touched. A petal sends out 24 jets of nine droplets each. Some start at the click, others along the exposed surface. Gravity bends their paths and the fine mist slows faster than the larger drops.

**From pulse to sound.** The pulse trace and heartbeat share a clock. Plucking speeds it up. Blood generates the two beats, the chimes and the short wet splatter as audio samples. The browser adds an echo to the heartbeat and chimes while the splatter stays dry.

### Inside the player

| File | Work it does |
| --- | --- |
| [rose.blood](rose.blood) | Grows the meshes, resolves visibility, simulates droplets and assigns new numbers. |
| [player.blood](player.blood) | Picks the visible part under the pointer, filters flick velocity, handles pinch zoom and advances the animation clock. |
| [pixels.blood](pixels.blood) | Builds a bitmap typeface and its nine palettes, updates changed tiles in a 1792 × 1800 RGBA buffer and computes the pulse trace and particle trails. |
| [sound.blood](sound.blood) | Schedules notes and synthesizes the heartbeat, chimes and splatter as mono PCM samples. |
| [garden.js](garden.js) | Connects browser events to WebAssembly, presents the framebuffer and overlays in Canvas, and plays cached samples through Web Audio with a feedback delay. |

The browser handles text smoothing and compositing, including the soft glow. The Wasm module runs without host imports. You can generate the flower, individual pixels and audio samples directly in Node.js.

## Test

```sh
bun install --frozen-lockfile
bun run test
bun run build:production
bunx playwright install --only-shell chromium webkit
bun run test:browser
```

[Module tests](test.mjs) check growth, picking, droplet origins, simultaneous bursts, falling leaves and thorns, regrowth, numbering, framebuffer redraws, pinch zoom and PCM output at three sample rates. [Browser tests](scripts/browser.mjs) check the built page, audio, touch input and social cards. The [GitHub Actions workflow](.github/workflows/test.yml) runs these checks without publishing.

## Benchmark

The first version drew each visible character with a separate Canvas call. Moving the flower into a shared pixel buffer cut median full-bloom frame time from **23.8 to 7.1 ms in Chromium** and **15 to 8 ms in WebKit** on an M1 Pro. Those measurements include a Canvas readback. The standalone file grew from about 72 to 100 KB.

After the browser setup above, run `bun run bench` to measure drawing time or `LIVE=1 bun run bench` to measure animation callback intervals. Set `ENGINE=webkit` to run either check in WebKit. See [measurements and methodology](docs/benchmark.md) for the comparison with the previous version.

## Capture the artwork

After building the page and installing Chromium, run `bun run cards` to redraw the [Open Graph](public/og.png) and [X](public/og-x.png) images. The cards use the browser's local Baskerville and Menlo fonts with system fallbacks. Rebuild the page to copy them into `dist/`.

Run `bun run demo` with FFmpeg on PATH to render [the MP4](docs/demo.mp4) and its [GIF preview](docs/demo.gif). The recorder clicks a thorn, a leaf and eight petals, then returns to the first regrown petal. It adds a small ring to show each click and captures the player’s own heartbeat, splatter and chimes through an offline audio context.

## Cloudflare

[Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) watches `main`. On each push it runs `bun run test && bun run build:production`, then `bun run deploy` publishes `dist/` to [rose.christianrotzoll.com](https://rose.christianrotzoll.com/).

The static build copies only the page, both preview images and third-party notices to `dist/`. The production origin defaults to `https://rose.christianrotzoll.com/`. For a fork, set `SITE_URL` when building, change the name and domain in [cloudflare.config.ts](cloudflare.config.ts), and update the live link above.

Check the package locally without publishing it.

```sh
bun run build:production
bun run deploy --dry-run
```

## License

[MIT](LICENSE) © 2026 Christian Rotzoll. See [third-party notices](public/THIRD_PARTY_NOTICES.txt) for the Blood runtime.

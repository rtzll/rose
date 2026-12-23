# Rose benchmarks

## Download size

Compared with the [first public player](https://github.com/rtzll/rose/tree/a0515c5), Rose now compiles with Blood’s `--opt=s` and gzips the Wasm **before** encoding it as Base64. That shrinks the embedded payload from 83,856 to 28,664 bytes. The browser unpacks it once at startup.

| Bytes | First release | Optimized |
| --- | ---: | ---: |
| Compiled Wasm | 62,891 | 51,447 |
| Complete HTML on disk | 100,453 | 46,184 |
| HTML with Zstandard | 40,456 | 29,309 |
| HTML with gzip | 40,534 | 28,691 |
| HTML with Brotli | 34,302 | 26,700 |

[The size script](../scripts/size.mjs) measures complete production pages with Node 26.15.1’s default compression settings. These are local response body sizes, excluding HTTP headers. The CDN may choose different settings. The social cards and demo are separate from the player.

**Compatibility.** Browsers with native gzip streams can run the HTML offline. If the API is missing or gzip decoding fails on the hosted page, Rose fetches the same module from `rose.wasm`. Those browsers download the page **and** the module. The browser tests simulate both failure cases and check that the normal path makes no Wasm request.

## Rendering and startup

The painter reports the rectangle covering changed and erased tiles so Canvas can skip the rest of the framebuffer. Blood reuses calculations across petal rows and skips triangles that cannot cover a character. The mesh, grid resolution, droplets and sound synthesis are unchanged.

Mean frame time in milliseconds, with p95 in parentheses. Lower is faster.

| Browser | Scene | First release | Optimized |
| --- | --- | ---: | ---: |
| Chromium | Full bloom | 7.30 (7.50) | 6.88 (7.10) |
| Chromium | Splatter | 7.92 (8.50) | 7.53 (8.60) |
| WebKit | Full bloom | 8.16 (10.00) | 7.54 (10.00) |
| WebKit | Splatter | 9.02 (11.00) | 8.37 (10.00) |

Four alternating rounds per browser and build yielded 360 full-bloom and 240 splatter frames each. The fixed clock includes the simulation, drawing and a one-pixel Canvas readback. The run used an Apple M1 Pro, headless Chromium 161.0.8219.4 and WebKit 27.2 at 1200 × 880, device scale 1, seed `B10D`.

Over 20 fresh pages per build on a local HTTP server, median time from navigation to the first animation request after the initial draw went from 50.8 to 48.7 ms in Chromium and 29 to 28 ms in WebKit. The server used Zstandard for Chromium and gzip for WebKit. These timings exclude display presentation and internet latency.

**Fidelity.** The five screenshots in each browser matched the first release byte for byte. A separate comparison of the two Wasm modules matched 810 frames across desktop, mobile and reduced motion, including seven overlapping bursts. All 303 PCM buffers matched at 44.1, 48 and 192 kHz.

## Reproduce the comparison

Follow the [README](../README.md#test) to install the test dependencies. From a Git checkout with the first release in its history, build both versions in separate directories.

```sh
previous=$(mktemp -d)
git archive a0515c5 | tar -x -C "$previous"
(cd "$previous" && node pack.mjs --production)
node pack.mjs --production
old="$previous/dist/index.html"
node scripts/size.mjs "$old" dist/index.html
ROUNDS=4 SHOTS="$previous/chromium" node scripts/bench.mjs "$old" dist/index.html
ENGINE=webkit ROUNDS=4 SHOTS="$previous/webkit" node scripts/bench.mjs "$old" dist/index.html
```

Set `LIVE=1` instead of `SHOTS` to measure animation callback intervals without readback. Omit the HTML paths to time only the current build. Results depend on hardware, browser, thermal state and background work.

## Earlier comparison with the Canvas renderer

The first public release painted the flower into a shared RGBA buffer. The original player drew a separate Canvas image for each visible character. Both use the same surface geometry, the same character grid and the same browser glow.

### Rendering time

The figures are milliseconds per frame, with the median followed by the 95th percentile in parentheses. Lower is faster.

| Browser | Scene | Earlier player | Blood framebuffer | Median speedup |
| --- | --- | ---: | ---: | ---: |
| Chromium | Full bloom | 23.8 (24.6) | 7.1 (7.4) | 3.35× |
| Chromium | Splatter | 23.5 (28.7) | 7.7 (8.5) | 3.05× |
| WebKit | Full bloom | 15 (18) | 8 (9) | 1.88× |
| WebKit | Splatter | 14 (17) | 9 (10) | 1.56× |

[The benchmark](../scripts/bench.mjs) advances both players on a fixed clock, times the frame callback and reads one pixel from the glow canvas to flush deferred work on that surface. These figures include simulation, drawing and readback. They exclude screen presentation, CSS composition and audio. The readback itself can change browser performance.

### Animation cadence

The second run lets the browser drive the animation at full bloom with no readback. Each figure covers 270 intervals over three runs. Values are milliseconds between successive `requestAnimationFrame` callbacks. They describe the headless browser's scheduling, which can differ from physical display refresh.

| Browser | Earlier mean | Blood mean | Earlier p95 | Blood p95 |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 24.94 | 17.16 | 33.4 | 16.8 |
| WebKit | 16.67 | 16.67 | 18.0 | 17.0 |

WebKit already delivered callbacks at about 60 Hz. The drawing time saved there leaves more room in the frame for other work.

### Visual and sound checks

Five matching screenshots per browser cover the bud, full bloom, hover, petal burst and regrowth. The table shows the mean absolute difference per RGB channel on a 0–255 scale across the full 1200 × 880 image.

| Engine | Bud | Bloom | Hover | Spray | Regrowth |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 0.026 | 0.127 | 0.128 | 0.122 | 0.120 |
| WebKit | 0.004 | 0.016 | 0.016 | 0.015 | 0.015 |

The bitmap edges differ slightly because Blood computes coverage for fractional dots. Most of the screen is black, so full-frame means are small. The largest single-channel differences were 8 in Chromium and 13 in WebKit.

The audio comparison used the original 14-second recording sequence, replayed offline in Chromium at 48 kHz. All 28 notes and 16 heartbeat pairs matched the earlier schedule to 0.1 ms, and the notes used the same pitches. The isolated splatter buffer matched sample for sample. The original and framebuffer mono mixes measured −33.556 and −33.522 dBFS RMS, respectively. Their waveforms differ slightly, particularly in the phase of the heartbeat. The current 10-second demo uses a different sequence of clicks.

### Cost

The JavaScript bridge shrank from 18,592 to 7,385 bytes. The compiled module grew from 33,097 to 62,891 bytes. At the time of the benchmark, the standalone HTML grew from 71,783 to 100,300 bytes before compression, including the embedded module. The new player also allocates a 12.3 MiB framebuffer in Wasm memory and caches audio clips on demand.

The earlier Canvas build predates this repository. This comparison used three rounds of 90 bloom and 60 burst frames per build in each browser.

# Rose rendering benchmark

Blood now paints the flower into a shared RGBA buffer. The original player drew a separate Canvas image for each visible character. Both use the same surface geometry, the same character grid and the same browser glow.

## Rendering time

The figures are milliseconds per frame, with the median followed by the 95th percentile in parentheses. Lower is faster.

| Browser | Scene | Earlier player | Blood framebuffer | Median speedup |
| --- | --- | ---: | ---: | ---: |
| Chromium | Full bloom | 23.8 (24.6) | 7.1 (7.4) | 3.35× |
| Chromium | Splatter | 23.5 (28.7) | 7.7 (8.5) | 3.05× |
| WebKit | Full bloom | 15 (18) | 8 (9) | 1.88× |
| WebKit | Splatter | 14 (17) | 9 (10) | 1.56× |

[The benchmark](../scripts/bench.mjs) advances both players on a fixed clock, times the frame callback and reads one pixel from the glow canvas to flush deferred work on that surface. These figures include simulation, drawing and readback. They exclude screen presentation, CSS composition and audio. The readback itself can change browser performance.

## Animation cadence

The second run lets the browser drive the animation at full bloom with no readback. Each figure covers 270 intervals over three runs. Values are milliseconds between successive `requestAnimationFrame` callbacks. They describe the headless browser's scheduling, which can differ from physical display refresh.

| Browser | Earlier mean | Blood mean | Earlier p95 | Blood p95 |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 24.94 | 17.16 | 33.4 | 16.8 |
| WebKit | 16.67 | 16.67 | 18.0 | 17.0 |

WebKit already delivered callbacks at about 60 Hz. The drawing time saved there leaves more room in the frame for other work.

## Visual and sound checks

Five matching screenshots per browser cover the bud, full bloom, hover, petal burst and regrowth. The table shows the mean absolute difference per RGB channel on a 0–255 scale across the full 1200 × 880 image.

| Engine | Bud | Bloom | Hover | Spray | Regrowth |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 0.026 | 0.127 | 0.128 | 0.122 | 0.120 |
| WebKit | 0.004 | 0.016 | 0.016 | 0.015 | 0.015 |

The bitmap edges differ slightly because Blood computes coverage for fractional dots. Most of the screen is black, so full-frame means are small. The largest single-channel differences were 8 in Chromium and 13 in WebKit.

The audio comparison used the original 14-second recording sequence, replayed offline in Chromium at 48 kHz. All 28 notes and 16 heartbeat pairs matched the earlier schedule to 0.1 ms, and the notes used the same pitches. The isolated splatter buffer matched sample for sample. The original and current mono mixes measured −33.556 and −33.522 dBFS RMS, respectively. Their waveforms differ slightly, particularly in the phase of the heartbeat. The current 10-second demo uses a different sequence of clicks.

## Cost

The JavaScript bridge shrank from 18,592 to 7,385 bytes. The compiled module grew from 33,097 to 62,891 bytes. At the time of the benchmark, the standalone HTML grew from 71,783 to 100,300 bytes before compression, including the embedded module. The new player also allocates a 12.3 MiB framebuffer in Wasm memory and caches audio clips on demand.

## Reproduce

Tested on an Apple M1 Pro with macOS 27.3.1, headless Chromium 161.0.8219.4 and WebKit 27.2 through Playwright. Three rounds per build alternate the order of the two files. Each browser contributed 270 full-bloom and 180 burst samples per build. The viewport was 1200 × 880 with a device scale of 1 and seed `B10D`. The earlier Canvas build predates this standalone repository.

Build the player and install Playwright as described in the [README](../README.md). Provide a saved HTML build as the first argument to compare two versions. Omit both paths to measure only the current build.

```sh
node scripts/bench.mjs previous.html dist/index.html
ENGINE=webkit node scripts/bench.mjs previous.html dist/index.html
LIVE=1 node scripts/bench.mjs previous.html dist/index.html
LIVE=1 ENGINE=webkit node scripts/bench.mjs previous.html dist/index.html
```

Set `ROUNDS` to change the number of passes. Set `SHOTS=work/frames` on a fixed-clock run to save the five matched frames for each input. Performance depends on browser, hardware, thermal state and background work.

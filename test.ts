import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mod = new WebAssembly.Module(readFileSync(new URL('rose.wasm', import.meta.url)));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
// Check the browser's typed ABI against the actual exports, including slice lengths.
function checkExports(exports: WebAssembly.Exports): asserts exports is RoseExports {
  assert.ok(exports.memory instanceof WebAssembly.Memory);
  if ('__wasm_call_ctors' in exports) assert.equal(typeof exports.__wasm_call_ctors, 'function');
  type Functions = Omit<RoseExports, 'memory' | '__wasm_call_ctors'>;
  const arities: { [K in keyof Functions]: Parameters<Functions[K]>['length'] } = {
    blood_alloc: 2,
    blood_free: 2,
    rose_init: 4,
    rose_step: 6,
    rose_pluck: 9,
    rose_place: 4,
    rose_start: 8,
    rose_input: 9,
    rose_frame: 6,
    rose_atlas: 2,
    rose_paint: 8,
    rose_sound: 3,
    rose_pcm: 5,
  };
  for (const [name, arity] of Object.entries(arities)) {
    const fn = exports[name];
    assert.ok(typeof fn === 'function', name);
    assert.equal(fn.length, arity, name);
  }
}
const instance = new WebAssembly.Instance(mod);
checkExports(instance.exports);
const e: RoseExports = instance.exports;
e.__wasm_call_ctors?.();
const base = 1024,
  stride = 7,
  gridEnd = base + 224 * 180 * stride,
  drops = 216,
  n = gridEnd + 30 * drops * 6;
const p = e.blood_alloc(n * 4, 16) >>> 0;
assert.ok(p);
const g = new Float32Array(e.memory.buffer, p, n);
const step = (dt = 0.05, id = 0, dx = 0, dy = 0) => e.rose_step(p, n, dt, id, dx, dy);
const init = (seed = 0xb10d, start = 7) => {
  e.rose_init(p, n, seed, start);
  step(0);
};
type Organs = Map<number, SurfacePoint[]>;
function pointsFor(organs: Organs, id: number) {
  const points = organs.get(id);
  assert.ok(points, 'Missing part ' + id);
  return points;
}
function inspect() {
  assert.ok(g.every(Number.isFinite));
  const organs: Organs = new Map();
  for (let i = base, k = 0; i < gridEnd; i += stride, k++) {
    if (g[i] === -999) continue;
    assert.ok(Number.isInteger(g[i + 1]) && g[i + 1] >= 0 && g[i + 1] < 20);
    assert.ok(Number.isInteger(g[i + 2]) && g[i + 2] >= 0 && g[i + 2] < 9);
    assert.ok(g[i + 3] >= 0 && g[i + 3] <= 1);
    const id = g[i + 4];
    const points = organs.get(id) ?? [];
    points.push([id, k % 224, Math.floor(k / 224), g[i], g[i + 5]]);
    organs.set(id, points);
  }
  return organs;
}
function grab(organs: Organs, leaf = false) {
  const choices = [...organs]
    .filter(([id]) => id > 0 && id <= 35 && id > 30 === leaf)
    .sort((a, b) => b[1].length - a[1].length);
  const points = choices[0][1];
  return points[Math.floor(points.length / 2)];
}
init(0xb10d, 0);
assert.deepEqual([...inspect().keys()], [0]);
for (let i = 0; i < 140; i++) step();
const all = inspect();
const petal = grab(all),
  leaf = grab(all, true);
const number = (id: number) => g[32 + 24 * id + 19];
assert.equal(number(petal[0]), petal[0]);
assert.ok(all.size > 18);
for (let i = 0; i < 6; i++) step(0.03, petal[0], 76, 49);
const before = pointsFor(inspect(), petal[0]);
assert.ok(before.length > 10);
const pluck = (pos: SurfacePoint) => e.rose_pluck(p, n, ...pos, 80, -30);
assert.equal(pluck(petal), 1);
assert.equal(pluck(petal), 0);
step(0, 0, 76, 49);
const after = inspect();
assert.ok(!after.has(petal[0]) && !after.has(-petal[0]));
const spray = (id: number) => gridEnd + (id - 1) * drops * 6;
const first = spray(petal[0]);
const slot = 32 + 24 * petal[0];
assert.equal(g[first], g[slot + 3]);
assert.equal(g[first + 1], g[slot + 4]);
const surface = new Set(before.map(([, x, y]) => x + 224 * y));
for (let j = 0; j < drops; j++) {
  const i = first + 6 * j;
  if (j >= 14 * 9) {
    const x = Math.round(g[i] / 6 + 112);
    const y = Math.round(172 - g[i + 1] / 7.65);
    assert.ok(surface.has(x + 224 * y));
  }
  assert.ok(g[i + 4] > 0 && g[i + 5] > 0 && g[i + 5] < 1.8);
}
const [x, y, vx, vy] = g.slice(first, first + 4);
assert.equal(pluck(leaf), 1);
step();
assert.equal(g[8], 2);
assert.ok(g[5] > 0.7);
assert.ok(inspect().has(-leaf[0]));
assert.ok(Math.abs(g[first + 2]) < Math.abs(vx));
assert.ok(g[first + 3] < vy);
assert.ok(g[first] !== x && g[first + 1] !== y);
for (let i = 0; i < 65; i++) step();
assert.equal(g[8], 0);
assert.equal(g[9], 2);
assert.equal(number(petal[0]), 31);
assert.equal(number(leaf[0]), 6);
assert.equal(g[14], 5);
assert.equal(pluck(petal), 0);
for (let i = 0; i < 48; i++) step();
assert.equal(g[8] + g[9], 0);
assert.ok(inspect().has(petal[0]));
assert.equal(pluck(petal), 1);
step(0);
const other = grab(inspect());
assert.notEqual(other[0], petal[0]);
assert.equal(pluck(other), 1);
assert.ok(g[spray(other[0]) + 5] > 0);
assert.notEqual(g[first + 2], vx);
for (let i = 0; i < 110; i++) {
  step();
  for (let k = base; k < gridEnd; k += stride) {
    if (g[k] <= -950) continue;
    const id = g[k + 4];
    assert.ok(id >= 0 || id < -30, 'A detached petal must never fall as a mesh');
    if (id === 0 || Math.abs(id) > 30) assert.ok(g[k + 2] >= 6);
  }
}
assert.deepEqual(
  [number(petal[0]), number(other[0])].sort((a, b) => a - b),
  [32, 33],
);
assert.equal(g[13], 33);
init();
assert.equal(g[13], 30);
const thorns = [36, 37, 38, 39, 40];
const grown = inspect();
for (const id of thorns) {
  const points = pointsFor(grown, id);
  assert.ok(points.length > 5);
  assert.equal(number(id), id - 35);
  const tip = points.reduce((a, b) => (a[4] > b[4] ? a : b));
  assert.equal(pluck(tip), 1);
  assert.equal(pluck(tip), 0);
}
step(0);
const dropped = inspect();
for (const id of thorns) {
  assert.ok(!dropped.has(id));
  assert.deepEqual(
    pointsFor(dropped, -id).map((v) => v.slice(1, 3)),
    pointsFor(grown, id).map((v) => v.slice(1, 3)),
  );
}
assert.equal(g[8], 5);
for (let i = 0; i < 64; i++) step();
assert.equal(g[9], 5);
assert.equal(g[13], 30);
assert.equal(g[14], 10);
for (let i = 0; i < 44; i++) step();
const restored = inspect();
for (const id of thorns) {
  assert.ok(restored.has(id));
  assert.equal(number(id), id - 30);
  assert.equal(pluck(pointsFor(restored, id)[0]), 1);
}
init();
// Repeated replacements of the same leaf and thorn have independent serials.
for (const id of [31, 36, 31, 31, 36]) {
  const points = pointsFor(inspect(), id);
  const previous = g.slice(13, 16);
  const index = id === 31 ? 2 : 1;
  assert.equal(pluck(points[Math.floor(points.length / 2)]), 1);
  for (let i = 0; i < 110; i++) step();
  previous[index]++;
  assert.deepEqual(g.slice(13, 16), previous);
  assert.equal(number(id), previous[index]);
}
init();
assert.deepEqual(Array.from(g.subarray(13, 16)), [30, 5, 5]);
const snapshot = g.slice();
init();
assert.ok(snapshot.every((v, k) => v === g[k]));
for (const seed of [0, 1, 345, 65535]) {
  init(seed);
  assert.ok(inspect().size > 16);
  assert.notEqual(g[4], snapshot[4]);
}
// Clear the bloom from the outside in, one petal per frame. Exercise every
// spray buffer at once, including the last slot at the end of Wasm memory.
init();
for (let remaining = 30; remaining > 0; remaining--) {
  assert.equal(pluck(grab(inspect())), 1);
  step();
}
assert.equal(g[8], 30);
assert.ok(![...inspect().keys()].some((id) => id > 0 && id <= 30));
for (let i = 0; i < 110; i++) step();
assert.equal(g[8] + g[9], 0);
assert.equal(g[13], 60);
assert.equal(new Set(Array.from({ length: 30 }, (_, i) => number(i + 1))).size, 30);
assert.ok(grab(inspect()));
e.blood_free(p, n * 4);
console.log(
  'Passed growth, picking, petal splatter, simultaneous bursts, thorn replacement, regrowth, pulse and seed tests.',
);

// Player, renderer and voices run without a DOM, Canvas or AudioContext.
// Allocate before taking views because memory.grow invalidates old views.
const blocks: Slice[] = [];
function block(length: number): Slice {
  const address = e.blood_alloc(length * 4, 16) >>> 0;
  assert.ok(address);
  blocks.push([address, length]);
  return [address, length];
}
const world = block(n),
  player = block(240000);
const atlas = block(160 * 2880),
  frame = block(1792 * 1800),
  cache = block(224 * 180);
const pcm = block(3 * 192000);
const data = new Float32Array(e.memory.buffer, ...world);
const state = new Float32Array(e.memory.buffer, ...player);
const pixels = new Uint32Array(e.memory.buffer, ...frame);
const tiles = new Uint32Array(e.memory.buffer, ...cache);
state.fill(0);
tiles.fill(0);
pixels.fill(0);
e.rose_place(...player, 1200, 880);
const start = (replay: number, reduced: number) =>
  e.rose_start(...world, ...player, 0xb10d, replay, reduced, 12345);
const input = (event: number, x = 0, y = 0, time = 0) =>
  e.rose_input(...world, ...player, event, x, y, time, 0);
const render = () => e.rose_paint(...world, ...atlas, ...frame, ...cache);
start(0, 1);
assert.equal(data[0], 7);
e.rose_atlas(...atlas);
render();
const bloom = pixels.slice();
assert.ok(bloom.some((v) => v >>> 24));
// A repeat paint needs no upload. Shrinking back to a bud must also erase
// the previous bloom, including tiles outside the new silhouette.
render();
assert.equal(data[18], 0);
start(1, 0);
render();
const [left, top, width, height] = data.slice(16, 20);
assert.ok(width > 0 && height > 0 && left + width <= 1792 && top + height <= 1800);
const canvas = bloom.slice();
for (let row = top; row < top + height; row++) {
  const offset = row * 1792 + left;
  canvas.set(pixels.subarray(offset, offset + width), offset);
}
assert.deepEqual(canvas, pixels);
assert.ok(tiles.some(Boolean));
assert.ok(pixels.filter(Boolean).length < bloom.filter(Boolean).length);
start(0, 1);
render();
assert.ok(
  pixels.every((v, i) => v === bloom[i]),
  'Stale pixels after reset',
);

input(6, 100, 0);
input(7, 250, 0);
assert.equal(state[2], 2.5);
input(7, 600, 0);
assert.ok(Math.abs(state[2] - 2.6) < 1e-5);
input(9);
assert.equal(state[2], 1);
input(10);
e.rose_frame(...world, ...player, 16, 200);
assert.equal(data[8], 1);
assert.equal(state[49], 0, 'Muted player queued sound');
assert.equal(state[50], 0, 'Reduced motion emitted sprites');
assert.equal(data[22], 0, 'Reduced motion must skip the flinch');
assert.equal(data[6], 0, 'Reduced motion must skip recoil');

// Keep the viewport, seed and clock fixed across gestures.
const advance = (frames: number, ms = 1000 / 60) => {
  for (let i = 0; i < frames; i++) e.rose_frame(...world, ...player, ms, i * ms);
};
const openRose = () => {
  start(0, 0);
  advance(96, 50);
};
const spring = (offset: number) =>
  Array.from({ length: 30 }, (_, j) => data[32 + (j + 1) * 24 + offset]);
// Sample the browser clock independently of the simulation's capped time step.
openRose();
const labelAt = (ms: number) => {
  e.rose_frame(...world, ...player, 16, ms);
  return state[39];
};
input(2, 800, 250);
assert.equal(labelAt(1000), 0);
const firstHit = state[9];
assert.ok(firstHit && state[35] === 10, 'Hover responds before the label');
assert.equal(labelAt(1179), 0);
assert.equal(labelAt(1230), 0.5);
assert.equal(labelAt(1280), 1);
input(2, 400, 250);
assert.equal(labelAt(1290), 0);
assert.ok(state[9] && state[9] !== firstHit);
assert.equal(labelAt(1570), 1);
input(5);
assert.equal(labelAt(1580), 0);
input(2, 400, 250);
assert.equal(labelAt(1590), 0);
assert.equal(labelAt(1870), 1);
input(1, 400, 250);
assert.equal(labelAt(1880), 0);
assert.equal(labelAt(2300), 0);

openRose();
input(2, 490, 250);
input(2, 690, 250);
advance(3);
assert.ok(
  spring(20).some((x) => x > 0),
  'A brush should bend the petals it crosses',
);
assert.equal(data[8], 0);

openRose();
input(1, 800, 250);
advance(6);
assert.ok(data[21] && data[25] > 0.75 && state[35] < 7, 'Press feedback');
input(3, 800, 250);
advance(4);
assert.ok(data[7] < 0 && data[24] > data[7], 'Right pluck and leaf lag');
assert.ok(spring(20).some(Math.abs), 'Nearby petals spring away');
assert.equal(data[23], 0, 'One pluck should not close the bloom');
advance(24);
assert.ok(Math.abs(state[53]) < 0.01, 'Cursor settles');

openRose();
input(1, 400, 250);
input(3, 400, 250);
advance(3);
assert.ok(data[7] > 0, 'Left pluck');
for (let i = 0; i < 5; i++) {
  input(10);
  advance(6);
}
assert.ok(data[23] > 0.5 && data[23] <= 1, 'Rapid clicks should fold the petals inward');
assert.ok(Math.abs(data[2] - data[4]) < 0.02, 'Plucking should never rotate the bloom');
advance(115, 50);
assert.ok(data[23] < 0.001 && Math.abs(data[7]) < 0.1);
assert.equal(data[8] + data[9], 0);
assert.ok(data.every(Number.isFinite));
console.log('Passed brushing, press, directional recoil, follow-through, cursor and flinch tests.');

// A double beat has a fixed time separation even as the rate changes.
openRose();
e.rose_sound(...player, 1);
const voices = () => Array.from({ length: state[49] }, (_, i) => state[160 + i * 4]);
for (const excited of [0, 1]) {
  state[49] = 0;
  data[5] = excited;
  state[27] = data[3] = 0.999;
  advance(1, 10);
  assert.deepEqual(voices(), [1]);
  assert.equal(data[26], 0);
  assert.equal(state[288], 0);
  assert.equal(state[34], excited ? 102 : 59);
  advance(2, 10);
  assert.ok(state[33] - state[84] > 9 && data[31] === 0);
  advance(5, 10);
  assert.ok(data[31] > 0.99);
  advance(15, 10);
  assert.ok(state[33] - state[103] > 4 && state[33] - state[84] < 3);
  advance(18, 10);
  assert.equal(data[31], 0);
  assert.deepEqual(voices(), [1]);
}
data[27] = 22;
data[5] = 0;
advance(12, 50);
assert.ok(state[34] < 55);
input(2, 400, 250);
advance(4);
assert.ok(
  spring(17).some((v) => v > 0),
  'Approach curl',
);
input(2, 520, 250);
advance(1);
assert.ok(state[323] > 0, 'Brush mark');
input(5);
advance(25);
assert.ok(state[323] === 0 && state[34] === 59, 'Brush faded, rose awake');

openRose();
input(1, 400, 250);
const held = 32 + 24 * state[12];
input(2, 480, 310, 100);
state[49] = 0;
advance(1);
assert.ok(voices().includes(13) && state[288] < 0);
assert.ok(state[42] > 0.5 && state[42] < 1 && state[43] > 0 && state[44] > 0);
const firstPull = Math.hypot(data[held + 15], data[held + 16]);
input(2, 560, 370, 200);
advance(1);
const nextPull = Math.hypot(data[held + 15], data[held + 16]);
assert.ok(nextPull > firstPull && nextPull < 115 && nextPull < firstPull * 2);
input(4);
advance(1);
assert.equal(data[29] + state[42] + data[8], 0, 'Cancel releases tension without plucking');

openRose();
const particles = () =>
  Array.from({ length: 160 }, (_, i) => 238000 + i * 8).filter((a) => state[a + 1] > 0);
input(1, 800, 250);
state[49] = 0;
input(3, 800, 250);
assert.ok(state[288] > 0 && voices().includes(0));
assert.ok(
  particles().some((a) => state[a + 6] < 0),
  'Mist',
);
advance(18);
assert.ok(
  particles().some((a) => state[a + 6] === 0),
  'Secondary breakup',
);
assert.ok(
  particles().some((a) => state[a + 6] > 0),
  'Adhesion to visible petal',
);
input(10);
advance(36, 50);
assert.equal(particles().length, 0, 'All mist and drips expire');
state[49] = 0;
advance(78, 50);
const pitches = voices().flatMap((v, i) => (v === 6 ? [state[161 + i * 4]] : []));
assert.deepEqual(pitches, [4, 7]);
for (const [part, voice] of [
  [33, 12],
  [39, 11],
]) {
  openRose();
  let hit = false;
  for (let k = 0; k < 224 * 180; k++) {
    const cell = base + k * stride;
    if (data[cell] < -950 || data[cell + 4] !== part) continue;
    const x = state[5] + ((k % 224) + 0.5) * state[3];
    const y = state[6] + (Math.floor(k / 224) + 0.5) * state[4];
    input(1, x, y);
    state[49] = 0;
    input(3, x, y);
    assert.deepEqual(voices(), [voice, 9, 10]);
    hit = true;
    break;
  }
  assert.ok(hit, 'Missing leaf or thorn target');
}
start(0, 1);
const stillTrace = state.slice(64, 126);
const stillTime = data[0];
state[49] = 0;
advance(25, 50);
assert.deepEqual(voices(), [1], 'Sound keeps time with reduced motion');
assert.deepEqual(state.slice(64, 126), stillTrace);
assert.equal(data[0], stillTime);
assert.equal(data[31], 0);
e.rose_sound(...player, 0);
console.log(
  'Passed heartbeat, rest, curl, brush marks, elastic drag, stereo, droplets and melody.',
);

start(0, 0);
e.rose_sound(...player, 1);
assert.equal(state[49], 2);
state[49] = 0;
input(10);
assert.equal(state[49], 3);
assert.equal(state[160], 0);
e.rose_frame(...world, ...player, 16, 250);
assert.ok(state[50] >= drops);
assert.ok(state.every(Number.isFinite));
for (const rate of [44100, 48000, 192000]) {
  for (let voice = 0; voice <= 13; voice++) {
    const length = e.rose_pcm(...pcm, voice, 5, rate);
    const samples = new Float32Array(e.memory.buffer, pcm[0], length);
    assert.ok(length > 0 && length <= pcm[1]);
    assert.ok(samples.every((v) => Math.abs(v) < 1));
    assert.ok(samples.some((v) => Math.abs(v) > 0.01));
    if (voice === 0) assert.equal(length, 4320);
    if (voice === 1) assert.equal(length, Math.floor(0.485 * rate));
  }
}
for (const [address, length] of blocks) e.blood_free(address, length * 4);
console.log('Passed framebuffer, reset, pinch, keyboard, reduced motion and PCM checks.');

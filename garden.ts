'use strict';
// Browser bindings. Blood owns the world, interaction state, pixels and PCM.
declare const roseModule: string;
function el<T extends HTMLElement>(id: string, type: new () => T) {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw Error('Missing #' + id);
  return element;
}
function context(canvas: HTMLCanvasElement) {
  const result = canvas.getContext('2d');
  if (!result) throw Error('Canvas 2D unavailable');
  return result;
}
const stage = el('stage', HTMLElement),
  sound = el('sound', HTMLButtonElement);
const plant = el('plant', HTMLCanvasElement),
  halo = el('halo', HTMLCanvasElement),
  hud = el('hud', HTMLCanvasElement);
const ctx = context(plant),
  glow = context(halo),
  ui = context(hud);
const atlas = document.createElement('canvas');
const seedArg = new URLSearchParams(location.search).get('seed') ?? '';
let seed = /^[\da-f]{1,4}$/i.test(seedArg) ? parseInt(seedArg, 16) : 0xb10d;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 224,
  H = 180,
  S = 7,
  BASE = 1024,
  gridEnd = BASE + W * H * S,
  drops = 216;
const count = gridEnd + 30 * drops * 6;
let wasm: RoseExports,
  ptr: number,
  grid: Float32Array,
  s: Float32Array,
  player: Slice,
  pixels: PaintBuffers,
  image: ImageData,
  pcm: Slice,
  previous: number;
type Contact = Pick<
  PointerEvent,
  'pointerId' | 'type' | 'button' | 'isTrusted' | 'x' | 'y' | 'timeStamp' | 'pointerType'
>;
const contacts = new Map<number, Contact>(),
  clips = new Map<number, AudioBuffer>();
let audio: AudioContext | undefined, output: GainNode, bus: GainNode;

function play() {
  if (!s[49] || !audio) return;
  const time = audio.currentTime;
  for (let i = 160; i < 160 + s[49] * 4; i += 4) {
    const voice = s[i],
      pitch = s[i + 1],
      key = 16 * voice + pitch;
    let clip = clips.get(key);
    if (!clip) {
      const rate = voice ? Math.min(192000, audio.sampleRate) : 24000;
      const n = wasm.rose_pcm(...pcm, voice, pitch, rate);
      clip = audio.createBuffer(1, n, rate);
      clip.copyToChannel(new Float32Array(wasm.memory.buffer, pcm[0], n), 0);
      clips.set(key, clip);
    }
    const source = audio.createBufferSource();
    source.buffer = clip;
    source.playbackRate.value = s[i + 3];
    const pan = s[288 + (i - 160) / 4];
    const dest = voice >= 2 && voice <= 10 ? bus : output;
    if (pan && audio.createStereoPanner) {
      const node = audio.createStereoPanner();
      node.pan.value = pan;
      source.connect(node).connect(dest);
    } else source.connect(dest);
    source.start(time + s[i + 2]);
  }
  s[49] = 0;
}

function toggle() {
  if (!audio) {
    audio = new AudioContext();
    bus = audio.createGain();
    output = audio.createGain();
    const echo = audio.createDelay(),
      repeat = audio.createGain();
    echo.delayTime.value = 0.375;
    repeat.gain.value = 0.29;
    bus.connect(output);
    output.connect(audio.destination);
    bus.connect(echo);
    echo.connect(repeat);
    repeat.connect(echo);
    repeat.connect(output);
  }
  void audio.resume();
  const on = !s[48];
  output.gain.setTargetAtTime(on ? 0.68 : 0, audio.currentTime, 0.028);
  sound.setAttribute('aria-pressed', String(on));
  const label = sound.querySelector('span');
  if (label) label.textContent = on ? 'Sound on' : 'Sound off';
  wasm.rose_sound(...player, Number(on));
  play();
}

function draw() {
  for (const canvas of [plant, halo]) {
    canvas.style.left = s[5] + 'px';
    canvas.style.top = s[6] + 'px';
    canvas.style.width = W * s[3] + 'px';
    canvas.style.height = H * s[4] + 'px';
  }
  wasm.rose_paint(ptr, count, ...pixels);
  // The painter includes both newly visible and erased tiles in the dirty rectangle.
  if (grid[18]) ctx.putImageData(image, 0, 0, grid[16], grid[17], grid[18], grid[19]);
  glow.clearRect(0, 0, halo.width, halo.height);
  glow.imageSmoothingQuality = 'medium';
  glow.drawImage(plant, 0, 0, halo.width, halo.height);
  ui.clearRect(0, 0, innerWidth, innerHeight);
  ui.fillStyle = '#ffae99';
  for (let i = 1792; i < 1792 + s[50] * 7; i += 7) {
    ui.globalAlpha = s[i + 2];
    if (s[i] < 0) ui.fillRect(s[i + 3], s[i + 4], s[i + 5], s[i + 6]);
    else ui.drawImage(atlas, s[i], s[i + 1], 8, 10, s[i + 3], s[i + 4], s[i + 5], s[i + 6]);
  }
  ui.globalAlpha = 1;
  ui.beginPath();
  for (let i = 0; i < 62; i++) ui.lineTo(s[32] + i, s[64 + i]);
  ui.strokeStyle = '#ed354b';
  ui.lineWidth = 1.2;
  ui.stroke();
  ui.font = '11px Menlo,monospace';
  ui.fillStyle = '#bd858b';
  ui.textAlign = 'left';
  ui.fillText(s[34] + ' BPM', s[32] + 72, s[33] + 4);
  const x = s[7],
    y = s[8];
  if (x < 0) return;
  ui.beginPath();
  ui.ellipse(
    x,
    y,
    s[35] * (1 + 0.85 * s[42]),
    s[35] * (1 - 0.28 * s[42]),
    Math.atan2(s[44], s[43]),
    0,
    Math.PI * 2,
  );
  ui.strokeStyle = s[9] ? '#ffebdf' : '#cc9e9c';
  ui.lineWidth = 1;
  ui.stroke();
  if (!s[9]) return;
  ui.fillStyle = '#fff5ed';
  ui.fillRect(x - 1, y - 1, 2, 2);
  if (!s[39]) return;
  ui.globalAlpha = s[39];
  ui.shadowColor = '#080000';
  ui.shadowBlur = 6;
  ui.textAlign = s[38] < 0 ? 'right' : 'left';
  const label = ['PETAL', 'LEAF', 'THORN'][s[36]] + ' ' + String(s[37]).padStart(2, '0');
  ui.fillText(label, x + s[38], y - 14);
  ui.shadowBlur = 0;
  ui.globalAlpha = 1;
}

function resize() {
  const dpr = Math.min(devicePixelRatio, 2);
  hud.width = Math.round(innerWidth * dpr);
  hud.height = Math.round(innerHeight * dpr);
  ui.setTransform(dpr, 0, 0, dpr, 0, 0);
  wasm.rose_place(...player, innerWidth, innerHeight);
}
function restart(replay = false) {
  wasm.rose_start(
    ptr,
    count,
    ...player,
    seed,
    Number(replay),
    Number(reduce),
    Math.random() * 2147483647,
  );
  play();
  draw();
}
function tick(now: number) {
  wasm.rose_frame(ptr, count, ...player, now - previous, now);
  previous = now;
  play();
  draw();
  requestAnimationFrame(tick);
}
function input(type: number, x = 0, y = 0, time = 0, touch = false) {
  wasm.rose_input(ptr, count, ...player, type, x, y, time, Number(touch));
  play();
}
function pointer(e: Contact) {
  const id = e.pointerId,
    down = e.type === 'pointerdown',
    move = e.type === 'pointermove';
  if (down && e.button !== 0) return;
  if (down && e.isTrusted) stage.setPointerCapture(id);
  if (!down && !move) contacts.delete(id);
  else if (down || contacts.has(id)) contacts.set(id, e);
  if (contacts.size > 1) {
    const [a, b] = contacts.values();
    input(down ? 6 : 7, a.x - b.x, a.y - b.y);
  } else {
    input(
      down ? 1 : move ? 2 : e.type === 'pointerup' ? 3 : 4,
      e.x,
      e.y,
      e.timeStamp,
      e.pointerType === 'touch',
    );
  }
}
function keydown(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  switch (e.key.toLowerCase()) {
    case 'r':
      return restart(true);
    case 'n':
      seed = (seed + 1 + Math.floor(Math.random() * 65535)) % 65536;
      return restart();
    case 's':
      return toggle();
    case '0':
      return input(9);
    case ' ':
      if (!(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        input(10);
      }
  }
}

async function moduleBytes() {
  if (typeof DecompressionStream === 'function') {
    try {
      const packed = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(roseModule)
        : Uint8Array.from(atob(roseModule), (c) => c.charCodeAt(0));
      const body = new Response(packed).body;
      if (!body) throw Error('Missing Wasm stream');
      const stream = body.pipeThrough(new DecompressionStream('gzip'));
      return await new Response(stream).arrayBuffer();
    } catch (error) {
      // Some browsers expose streams but cannot decode gzip.
      if (location.protocol === 'file:') throw error;
    }
  }
  if (location.protocol === 'file:')
    throw Error('Open Rose over HTTP or use a browser with gzip support.');
  const response = await fetch('rose.wasm');
  if (!response.ok) throw Error('Could not load rose.wasm (' + response.status + ')');
  return response.arrayBuffer();
}

async function boot() {
  const bytes = await moduleBytes();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  if (!(instance.exports.memory instanceof WebAssembly.Memory)) throw Error('Missing Wasm memory');
  wasm = instance.exports as RoseExports;
  wasm.__wasm_call_ctors?.();
  plant.width = W * 8;
  plant.height = H * 10;
  halo.width = W * 2;
  halo.height = H * 2;
  atlas.width = 160;
  atlas.height = 2880;
  // Finish all allocations before creating views, since Wasm memory can grow.
  const allocate = (n: number): Slice => {
    const p = wasm.blood_alloc(n * 4, 16) >>> 0;
    if (!p) throw Error('Could not allocate the rose player.');
    return [p, n];
  };
  [ptr] = allocate(count);
  player = allocate(240000);
  const tiles = allocate(atlas.width * atlas.height),
    frame = allocate(plant.width * plant.height);
  pixels = [...tiles, ...frame, ...allocate(W * H)];
  pcm = allocate(3 * 192000);
  const memory = wasm.memory.buffer;
  const rgba = ([p, n]: Slice, w: number) =>
    new ImageData(new Uint8ClampedArray(memory, p, n * 4), w);
  grid = new Float32Array(memory, ptr, count);
  s = new Float32Array(memory, ...player);
  s.fill(0);
  new Uint32Array(memory, pixels[4], pixels[5]).fill(0);
  wasm.rose_atlas(...tiles);
  context(atlas).putImageData(rgba(tiles, atlas.width), 0, 0);
  image = rgba(frame, plant.width);
  image.data.fill(0);
  stage.style.cursor = 'none';
  stage.onpointerdown = stage.onpointermove = stage.onpointerup = stage.onpointercancel = pointer;
  stage.onpointerleave = () => input(5);
  stage.onwheel = (e) => {
    e.preventDefault();
    input(8, 0, e.deltaY);
  };
  sound.onclick = toggle;
  addEventListener('keydown', keydown);
  addEventListener('resize', resize);
  resize();
  restart();
  previous = performance.now();
  requestAnimationFrame(tick);
}
boot().catch((error: unknown) => {
  el('err', HTMLElement).textContent = error instanceof Error ? error.message : String(error);
  console.error(error);
});

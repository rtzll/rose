// ffi.blood passes slices as byte offsets followed by element counts.
type Slice = [address: number, length: number];
type SurfacePoint = [id: number, col: number, row: number, depth: number, u: number];
type PaintBuffers = [...Slice, ...Slice, ...Slice];

type RoseExports = {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?(): void;
  blood_alloc(bytes: number, alignment: number): number;
  blood_free(address: number, bytes: number): void;
  rose_init(...args: [...Slice, seed: number, start: number]): void;
  rose_step(...args: [...Slice, delta: number, hover: number, dx: number, dy: number]): void;
  rose_pluck(...args: [...Slice, ...SurfacePoint, vx: number, vy: number]): number;
  rose_place(...args: [...Slice, width: number, height: number]): void;
  rose_start(
    ...args: [...Slice, ...Slice, seed: number, replay: number, reduce: number, entropy: number]
  ): void;
  rose_input(
    ...args: [...Slice, ...Slice, event: number, x: number, y: number, now: number, touch: number]
  ): void;
  rose_frame(...args: [...Slice, ...Slice, elapsed: number, now: number]): void;
  rose_atlas(...tiles: Slice): void;
  rose_paint(...args: [...Slice, ...PaintBuffers]): void;
  rose_sound(...args: [...Slice, enabled: number]): void;
  rose_pcm(...args: [...Slice, voice: number, pitch: number, rate: number]): number;
};

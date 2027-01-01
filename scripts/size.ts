import { readFileSync } from 'node:fs';
import { brotliCompressSync, gzipSync, zstdCompressSync } from 'node:zlib';

// Use the complete page, including inline notices, markup and the Wasm loader.
// These are reproducible local body sizes, not a prediction of any CDN's settings.
const files: string[] = process.argv.slice(2);
if (!files.length) files.push('dist/index.html');
for (const file of files) {
  const page = readFileSync(file);
  const bytes = {
    html: page.length,
    gzip: gzipSync(page).length,
    zstd: zstdCompressSync(page).length,
    brotli: brotliCompressSync(page).length,
  };
  console.log(file, bytes);
}

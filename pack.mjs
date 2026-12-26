import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  copyFileSync,
  existsSync,
} from 'node:fs';
import { gzipSync } from 'node:zlib';

const wasm = read('rose.wasm');
const mod = new WebAssembly.Module(wasm);
if (WebAssembly.Module.imports(mod).length) throw Error('Unexpected host dependency');
const production = process.argv.includes('--production');
const origin = production
  ? new URL(process.env.SITE_URL || 'https://rose.christianrotzoll.com/').origin + '/'
  : './';
// Spend a little more time packing the release. Both paths emit ordinary gzip,
// so offline builds still work with just Node and the browser loader stays tiny.
const packed = production
  ? Buffer.from(await (await import('@gfx/zopfli')).gzipAsync(wasm, { numiterations: 5 }))
  : gzipSync(wasm, { level: 9 });
const js = 'const roseModule = "' + packed.toString('base64') + '";';
// Keep license notices with the single-file build when it travels offline.
const notices = [read('LICENSE', 'utf8'), read('public/THIRD_PARTY_NOTICES.txt', 'utf8')].join('\n');
const html = read('index.html', 'utf8')
  .replace('<html lang="en">', () => '<html lang="en">\n<!--\n' + notices + '\n-->')
  .replace('%ICON%', read('public/favicon.svg', 'base64'))
  .replace('<script src="module.js"></script>', () => '<script>' + js + '</script>')
  .replace(
    '<script src="garden.js"></script>',
    () => '<script>' + read('garden.js', 'utf8') + '</script>',
  )
  .replaceAll('%SITE%', origin);
mkdirSync('dist', { recursive: true });
// Only browsers without native gzip decoding request this copy.
write('dist/rose.wasm', wasm);
for (const file of ['og.png', 'og-x.png', 'THIRD_PARTY_NOTICES.txt']) {
  if (!production && !existsSync('public/' + file)) continue;
  copyFileSync('public/' + file, 'dist/' + file);
}
write('dist/index.html', html);

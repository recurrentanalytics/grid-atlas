import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// After the build, list every hashed asset in the service worker's precache and version its cache
// name by the asset hashes, so the whole atlas (3D chunk included) works offline after one visit.
function precacheAssets() {
  return {
    name: 'precache-assets',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve('dist');
      const files = fs.readdirSync(path.join(dist, 'assets')).map((f) => `./assets/${f}`).sort();
      const swPath = path.join(dist, 'sw.js');
      const hash = crypto.createHash('sha1').update(files.join('|')).digest('hex').slice(0, 8);
      const sw = fs.readFileSync(swPath, 'utf8')
        .replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(files)};`)
        .replace("'grid-atlas-v1'", `'grid-atlas-${hash}'`);
      fs.writeFileSync(swPath, sw);
    },
  };
}

// Relative base so the build works from any sub-path (GitHub Pages, recurrentanalytics.com/grid/ ...).
export default defineConfig({
  base: './',
  plugins: [precacheAssets()],
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});

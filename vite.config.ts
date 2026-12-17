import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/**
 * Generates /sw.js at build time with the exact list of files to precache.
 * The version is a hash of every precached file, so any change ships a new worker.
 */
function serviceWorker(): Plugin {
  return {
    name: 'dima-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js');
      const publicFiles = walk('public')
        .map((p) => relative('public', p).split(sep).join('/'))
        .filter((f) => !f.endsWith('.txt') && !f.startsWith('.') && !f.startsWith('_'));
      const assets = ['./', ...files, ...publicFiles].filter((f) => f !== 'index.html');
      const hash = createHash('sha256');
      for (const f of files) {
        const item = bundle[f];
        hash.update(f);
        hash.update(item.type === 'chunk' ? item.code : (item.source as string | Uint8Array));
      }
      for (const f of publicFiles) hash.update(f).update(readFileSync(join('public', f)));
      hash.update(readFileSync('src/sw.template.js'));
      const version = hash.digest('hex').slice(0, 12);
      const template = readFileSync('src/sw.template.js', 'utf8');
      const code = template
        .replace('__VERSION__', version)
        .replace('__ASSETS__', JSON.stringify(assets.sort(), null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: code });
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  base: './',
  build: { target: 'es2020', sourcemap: false, assetsInlineLimit: 0 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as never);

// The deployed functions carry their libraries inside them: nothing is installed at deploy time.
// (The first deploy failed with "Cannot find package '@netlify/blobs'".) Run after every change in src/.
import { build } from 'esbuild';
await build({
  entryPoints: { api: 'src/api.ts', remind: 'src/remind.ts' },
  outdir: 'dist', outExtension: { '.js': '.mjs' }, bundle: true, platform: 'node', target: 'node22', format: 'esm', legalComments: 'none',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});

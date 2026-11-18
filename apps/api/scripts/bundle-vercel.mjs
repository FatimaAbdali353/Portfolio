/**
 * Bundles the API into one file for Vercel: api/index.mjs (generated, not kept in git).
 * The shared TypeScript packages are included; `sharp` (a native image library) stays outside and is installed by Vercel.
 */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
await build({
  entryPoints: [`${root}src/vercel-entry.ts`],
  outfile: `${root}api/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['sharp'],
  // Some bundled libraries still use require(); this lets them do that inside an ES module.
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  legalComments: 'none',
  logLevel: 'info',
});

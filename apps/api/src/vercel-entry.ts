import { createLiveApp } from './live-app';

/**
 * The entry point Vercel runs. `pnpm --filter @portfolio/api bundle` turns this and everything it uses into the single file
 * api/index.mjs (Vercel then serves it as a function, see vercel.json). The app is built once per warm function.
 */
const { app } = createLiveApp();

export default { fetch: app.fetch };

import { createLiveApp } from './live-app';

/**
 * The entry point Vercel runs. `pnpm --filter @portfolio/api bundle` turns this and everything it uses into the single file
 * bundle/server.mjs, which the small api/index.mjs hands to Vercel as the function (see vercel.json). The app is built once per warm function.
 */
const { app } = createLiveApp();

export default { fetch: app.fetch };

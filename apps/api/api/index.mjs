// The one function Vercel serves. Vercel needs a real file here before the build starts, so this only points to the
// bundle that the build command creates (`pnpm --filter @portfolio/api bundle` -> bundle/server.mjs, not kept in git).
export { default } from '../bundle/server.mjs';

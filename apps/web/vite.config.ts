import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import type { SeoConfig } from './src/seo/build';
import { withCsp } from '../../packages/utils/src/csp';
import { headTags, robotsTxt, sitemapXml } from './src/seo/build';

/** Adds the search-engine tags to the page and writes robots.txt and sitemap.xml when the site is built. */
function seoPlugin(config: SeoConfig): Plugin {
  return {
    name: 'portfolio-seo',
    transformIndexHtml: (html) => html.replace('</head>', `${headTags(config)}  </head>`),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(config) });
      const sitemap = sitemapXml(config);
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
    },
  };
}

/** Adds the browser security policy (CSP) to the built page: scripts only from the page itself, data only to the API. Not used while developing. */
function cspPlugin(env: Record<string, string>): Plugin {
  const extra = (env['VITE_CSP_EXTRA_HOSTS'] ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  return {
    name: 'portfolio-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        withCsp(html, {
          apiUrl: env['VITE_API_URL'],
          imageHosts: ['https://*.supabase.co', ...extra],
          connectHosts: extra,
          upgradeInsecure: env['VITE_APP_ENV'] === 'production',
        }),
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const seo: SeoConfig = {
    siteUrl: env['VITE_SITE_URL'],
    production: env['VITE_APP_ENV'] === 'production',
    apiUrl: env['VITE_API_URL'],
  };
  return {
    plugins: [react(), tailwindcss(), seoPlugin(seo), cspPlugin(env)],
    server: {
      // In development the website asks its own address for /api and Vite forwards it to the local API (no CORS needed).
      proxy: { '/api': 'http://localhost:8787' },
    },
  };
});

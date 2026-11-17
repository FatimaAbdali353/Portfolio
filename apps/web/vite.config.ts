import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import type { SeoConfig } from './src/seo/build';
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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const seo: SeoConfig = {
    siteUrl: env['VITE_SITE_URL'],
    production: env['VITE_APP_ENV'] === 'production',
    apiUrl: env['VITE_API_URL'],
  };
  return {
    plugins: [react(), tailwindcss(), seoPlugin(seo)],
    server: {
      // In development the website asks its own address for /api and Vite forwards it to the local API (no CORS needed).
      proxy: { '/api': 'http://localhost:8787' },
    },
  };
});

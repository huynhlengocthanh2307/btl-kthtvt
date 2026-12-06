import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'resolve-og-image-absolute-url',
        transformIndexHtml(html: string): string {
          const normalizeOrigin = (raw?: string): string => {
            const cleaned = (raw || '').trim().replace(/\/+$/, '');
            if (!cleaned || cleaned.includes('MY_APP_URL')) return '';
            if (/^https?:\/\//i.test(cleaned)) return cleaned;
            return `https://${cleaned}`;
          };
          const origin =
            normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
            normalizeOrigin(process.env.VERCEL_URL) ||
            normalizeOrigin(process.env.URL) ||
            normalizeOrigin(process.env.DEPLOY_PRIME_URL) ||
            normalizeOrigin(process.env.CF_PAGES_URL) ||
            normalizeOrigin(process.env.APP_URL);
          if (!origin) {
            return html;
          }
          const absoluteImg = `${origin}/og-image.png`;
          return html
            .replaceAll('content="/og-image.png"', `content="${absoluteImg}"`)
            .replaceAll('"image": "/og-image.png"', `"image": "${absoluteImg}"`)
            .replace(
              '<meta property="og:type" content="website" />',
              `<meta property="og:type" content="website" />\n    <meta property="og:url" content="${origin}/" />\n    <link rel="canonical" href="${origin}/" />`
            );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

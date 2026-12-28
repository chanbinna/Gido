import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Lets phones add the site to the home screen as an app. Not needed inside Claude.
const installable: Plugin = {
  name: 'installable',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'icon', href: '/icon-192.png' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'theme-color', content: '#f2f2f7', media: '(prefers-color-scheme: light)' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'theme-color', content: '#000000', media: '(prefers-color-scheme: dark)' }, injectTo: 'head' },
  ],
};

// `vite build` = your own site (Supabase). `--mode claude` = one HTML file for the Claude artifact.
export default defineConfig(({ mode }) => {
  const claude = mode === 'claude';
  return {
    plugins: [react(), ...(claude ? [viteSingleFile()] : [installable])],
    resolve: { alias: { '#backend': fileURLToPath(new URL(`./src/backend/${claude ? 'claude' : 'supabase'}.tsx`, import.meta.url)) } },
    // the PDF code holds characters that an artifact upload refuses unless they are escaped
    esbuild: claude ? { charset: 'ascii' } : {},
    build: { outDir: claude ? 'dist-claude' : 'dist', copyPublicDir: !claude },
  };
});

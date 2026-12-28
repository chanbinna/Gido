import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build` = your own site (Supabase). `--mode claude` = one HTML file for the Claude artifact.
export default defineConfig(({ mode }) => {
  const claude = mode === 'claude';
  return {
    plugins: [react(), ...(claude ? [viteSingleFile()] : [])],
    resolve: { alias: { '#backend': fileURLToPath(new URL(`./src/backend/${claude ? 'claude' : 'supabase'}.tsx`, import.meta.url)) } },
    build: { outDir: claude ? 'dist-claude' : 'dist' },
  };
});

import { existsSync } from 'node:fs';
import assets from './scripts/local-assets.json';
import { fileURLToPath } from 'node:url';
import tailwind from '@tailwindcss/postcss';
import { defineConfig } from 'vite';

export default defineConfig({
  define: { __HAS_CITY_ASSETS__: JSON.stringify(assets.every(path => existsSync(new URL(path, import.meta.url)))) },
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  css: { postcss: { plugins: [tailwind()] } },
});

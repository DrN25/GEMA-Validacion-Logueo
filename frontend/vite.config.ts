import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { localExcelPlugin } from './viteLocalExcelPlugin.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localDataDir = path.resolve(__dirname, '..', 'excel');
const localMetaFile = path.resolve(__dirname, '.local-excel-state.json');

export default defineConfig({
  plugins: [react(), localExcelPlugin(localDataDir, localMetaFile)],
  server: {
    port: 5177,
    strictPort: false,
    host: '127.0.0.1',
  },
  test: {
    environment: 'jsdom',
    globals: false,
  },
});

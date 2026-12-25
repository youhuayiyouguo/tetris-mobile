import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    cssCodeSplit: false,
    reportCompressedSize: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});

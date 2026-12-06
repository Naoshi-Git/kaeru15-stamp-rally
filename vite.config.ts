import { defineConfig } from 'vite';

export default defineConfig({
  base: '/kaeru15-stamp-rally/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2020'
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts']
  }
});

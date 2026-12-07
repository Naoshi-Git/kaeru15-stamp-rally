import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function injectSwPrecacheAssets(): Plugin {
  return {
    name: 'inject-sw-precache-assets',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return;

      const builtFiles = fs
        .readdirSync(assetsDir)
        .filter((f) => /\.(?:js|css)$/i.test(f))
        .map((f) => `'./assets/${f}'`);

      const swSrc = fs.readFileSync(swPath, 'utf-8');
      const updated = swSrc.replace('/*__VITE_BUILT_ASSETS__*/', builtFiles.join(',\n  '));
      fs.writeFileSync(swPath, updated, 'utf-8');
    }
  };
}

export default defineConfig({
  base: '/kaeru15-stamp-rally/',
  plugins: [injectSwPrecacheAssets()],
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

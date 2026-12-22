
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const CJS_VIRTUAL_PREFIX = 'virtual:ar-studio-cjs:';

// CommonJS leaves that Vite would otherwise hand to the browser as raw ESM when
// they are imported from an unoptimized dependency.
const CJS_LEAVES = {
  long: `
    import Long from 'long';
    export default Long;
  `,
  seedrandom: `
    import seedrandom from 'seedrandom';
    export default seedrandom;
    export const alea = seedrandom.alea;
    export const xor128 = seedrandom.xor128;
    export const xorwow = seedrandom.xorwow;
    export const xorshift7 = seedrandom.xorshift7;
    export const xor4096 = seedrandom.xor4096;
    export const tychei = seedrandom.tychei;
  `,
};

function cjsInteropForRawDeps() {
  return {
    name: 'ar-studio:cjs-interop-for-raw-deps',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.startsWith(CJS_VIRTUAL_PREFIX)) return '\0' + source;

      if (!importer || !CJS_LEAVES[source]) return null;

      const normalizedImporter = importer.replace(/\\/g, '/');
      if (
        normalizedImporter.includes('/node_modules/mind-ar/') ||
        normalizedImporter.includes('/node_modules/@tensorflow/')
      ) {
        return '\0' + CJS_VIRTUAL_PREFIX + source;
      }
      return null;
    },
    load(id) {
      if (!id.startsWith('\0' + CJS_VIRTUAL_PREFIX)) return null;
      const name = id.slice(('\0' + CJS_VIRTUAL_PREFIX).length);
      return CJS_LEAVES[name] ?? null;
    },
  };
}

export default defineConfig({
  // GitHub Pages serves this project site from /AR-STUDIO/. The deploy workflow
  // sets GITHUB_PAGES=true so only that build uses the subpath; local dev,
  // Cloudflare Pages and any root-domain host stay at '/'.
  base: process.env.GITHUB_PAGES === 'true' ? '/AR-STUDIO/' : '/',

  plugins: [react(), cjsInteropForRawDeps()],

  resolve: {
    alias: {
      // MindAR's three build imports `three/addons/...`; keep that mapping
      // explicit for older three package export maps and Vite pre-bundling.
      'three/addons': 'three/examples/jsm',
    },
  },

  optimizeDeps: {
    // MindAR's compiler entry imports a worker with `?worker&inline`, which
    // esbuild cannot pre-bundle, so MindAR itself stays excluded. Its raw
    // compiler source still pulls TensorFlow.js, and TensorFlow's CommonJS
    // leaves (`long`, `seedrandom`) must be pre-bundled and reached through the
    // virtual modules above. Without this, Vite serves `long/src/long.js` as
    // ESM and the compiler fails with "module is not defined".
    exclude: ['mind-ar'],
    include: ['@msgpack/msgpack', 'long', 'seedrandom'],
  },

  build: {
    target: 'es2020',
    sourcemap: false,
    // MindAR's runtime (~2 MB) and the optional TensorFlow-backed compiler
    // (~1.6 MB) are intentionally lazy chunks; they never load on first paint.
    chunkSizeWarningLimit: 2200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },

  server: {
    port: 5173,
    host: true,
  },
});

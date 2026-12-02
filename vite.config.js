import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  esbuild: { jsxFactory: 'h', jsxFragment: 'Fragment', jsxInject: "import { h, Fragment } from 'preact'" },
  build: { target: 'es2019', chunkSizeWarningLimit: 3000 },
});

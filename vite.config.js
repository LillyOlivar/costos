import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas para que dist/ funcione en GitHub Pages (incluido un
  // sitio de proyecto servido desde /<repositorio>/).
  base: './',
  test: {
    environment: 'jsdom',
  },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('framer-motion') ||
              id.includes('motion-dom') ||
              id.includes('motion-utils')
            ) {
              return 'vendor-motion';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('browser-image-compression')) {
              return 'vendor-media';
            }
            if (
              id.includes('react-markdown') ||
              id.includes('remark-') ||
              id.includes('rehype-') ||
              id.includes('unified') ||
              id.includes('mdast') ||
              id.includes('hast') ||
              id.includes('micromark') ||
              id.includes('unist') ||
              id.includes('vfile') ||
              id.includes('property-information') ||
              id.includes('devlop') ||
              id.includes('decode-named-character-reference') ||
              id.includes('character-entities') ||
              id.includes('comma-separated-tokens') ||
              id.includes('space-separated-tokens') ||
              id.includes('html-url-attributes') ||
              id.includes('trim-lines')
            ) {
              return 'vendor-markdown';
            }
            if (
              id.includes('react-router') ||
              id.includes('@remix-run') ||
              id.includes('react-dom') ||
              /[\\/]node_modules[\\/]react[\\/]/.test(id) ||
              id.includes('scheduler')
            ) {
              return 'vendor-react';
            }
            return 'vendor-misc';
          }
          const matchI18n = id.match(/[\\/]src[\\/]i18n[\\/](es|en|ja|pt|de)\.js$/);
          if (matchI18n) {
            return `i18n-${matchI18n[1]}`;
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
    include: ['src/tests/**/*.test.{js,jsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'src/utils/**',
        'src/components/DtiBadge.jsx',
        'src/components/FormularioConfirmacionEscaneo.jsx',
        'src/components/ModalConfirmacionEliminarAnalisis.jsx',
      ],
    },
  },
});

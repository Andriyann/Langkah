import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwind()],
  build: {
    cssCodeSplit: false,
    rollupOptions: {
      input: 'src/main.jsx',
      output: {
        entryFileNames: 'assets/langkah.js',
        assetFileNames: ({ names }) => names.some(name => name.endsWith('.css'))
          ? 'assets/langkah.css' : 'assets/[name]-[hash][extname]'
      }
    }
  }
});

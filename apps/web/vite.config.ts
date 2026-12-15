import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
export default defineConfig(({ command }) => {
  // Build semantics must not inherit NODE_ENV=development from local API setup.
  if (command === 'build') process.env.NODE_ENV = 'production';
  return {
    envDir: '../../',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:4000',
        '/socket.io': { target: 'http://127.0.0.1:4000', ws: true },
      },
    },
    build: { chunkSizeWarningLimit: 800 },
  };
});

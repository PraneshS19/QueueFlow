import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
export default defineConfig(({ command, mode }) => {
  // Build semantics must not inherit NODE_ENV=development from local API setup.
  if (command === 'build') process.env.NODE_ENV = 'production';
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const apiPort = process.env.PORT || loadEnv(mode, root, '').PORT || '4000';
  const apiTarget = `http://127.0.0.1:${apiPort}`;
  return {
    envDir: '../../',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      proxy: {
        '/api': apiTarget,
        '/socket.io': { target: apiTarget, ws: true },
      },
    },
    build: { chunkSizeWarningLimit: 800 },
  };
});

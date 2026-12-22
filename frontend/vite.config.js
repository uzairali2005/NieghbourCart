import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Sends /api requests to the backend, so no CORS setup is needed
  server: { proxy: { '/api': 'http://localhost:4000' } },
});

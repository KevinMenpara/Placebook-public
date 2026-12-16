import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Keep the REACT_APP_* names used by the workflows and Render docs.
  envPrefix: ['VITE_', 'REACT_APP_'],
  build: { outDir: 'build' },
  server: { port: 3000 },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // THE ELITES MUSEUM: served by the museum at /defis/docagent/
  base: '/defis/docagent/',
  build: { outDir: '../../public/defis/docagent', emptyOutDir: true },
});

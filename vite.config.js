import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Flutter build files are locked while the app builds and crash the watcher on Windows.
  server: { watch: { ignored: ['**/flutter_app/**'] } },
});

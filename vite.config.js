import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // React in its own file stays cached in guests' browsers when the site's code changes
  build: { rollupOptions: { output: { manualChunks: id => (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id) ? 'react' : undefined) } } },
  // Flutter build files are locked while the app builds and crash the watcher on Windows.
  server: { watch: { ignored: ['**/flutter_app/**'] } },
});

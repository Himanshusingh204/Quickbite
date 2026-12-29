import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => {
  // .env holds NODE_ENV=development for the local server; without this a build would be a development build too
  if (command === 'build') { process.env.VITE_USER_NODE_ENV = ''; process.env.NODE_ENV = 'production'; }
  return {
  plugins: [react()],
  // React in its own file stays cached in guests' browsers when the site's code changes
  build: { rollupOptions: { output: { manualChunks: id => (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id) ? 'react' : undefined) } } },
  // Flutter build files are locked while the app builds and crash the watcher on Windows.
  server: { watch: { ignored: ['**/flutter_app/**'] } },
  };
});

/** `npm run dev:all`: the API on port 3001 and the website on port 5173, each in its own process. */
import { spawn } from 'node:child_process';

const run = args => spawn(process.execPath, args, { stdio: 'inherit' });
const children = [run(['server.js']), run(['node_modules/vite/bin/vite.js', '--port', '5173', '--strictPort'])];
for (const child of children) child.on('exit', code => { for (const other of children) other.kill(); process.exitCode ||= code ?? 0; });

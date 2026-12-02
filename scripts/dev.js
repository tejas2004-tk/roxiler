import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const commands = [
  ['--watch', '--env-file-if-exists=.env', 'server/index.js'],
  [fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))],
];
const children = commands.map((args) => spawn(process.execPath, args, { stdio: 'inherit' }));
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (child.exitCode == null && child.signalCode == null) child.kill();
  }
}

for (const child of children) {
  child.on('error', (error) => { console.error(error.message); stop(1); });
  child.on('exit', (code) => stop(code ?? 1));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

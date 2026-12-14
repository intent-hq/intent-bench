import { watch } from 'node:fs';
import { spawn } from 'node:child_process';

let running = false;
let dirty = false;
let timer;
function build() {
  if (running) {
    dirty = true;
    return;
  }
  running = true;
  const child = spawn(process.execPath, [process.env.npm_execpath, 'build'], { stdio: 'inherit' });
  child.on('close', () => {
    running = false;
    if (dirty) {
      dirty = false;
      build();
    }
  });
}
watch('.', { recursive: true }, (_, file) => {
  if (!file || /^(dist|node_modules|\.git)(\/|\\|$)/.test(file)) return;
  clearTimeout(timer);
  timer = setTimeout(build, 150);
});
build();

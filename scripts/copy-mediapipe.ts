// T-62a: self-host the MediaPipe Tasks Vision WASM runtime (never loaded from a CDN).
// Copies node_modules/@mediapipe/tasks-vision/wasm/* -> public/mediapipe/wasm/. Idempotent.
// Usage: npm run copy:mediapipe
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = join('node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join('public', 'mediapipe', 'wasm');

mkdirSync(dest, { recursive: true });
for (const f of readdirSync(src)) {
  copyFileSync(join(src, f), join(dest, f));
}

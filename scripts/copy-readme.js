import fs from 'node:fs';
import path from 'node:path';

const src = 'README.md';
const dest = 'packages/react-grab/README.md';

try {
  fs.copyFileSync(src, dest);
  console.log(`Successfully copied ${src} to ${dest}`);
} catch (err) {
  console.error(`Error copying ${src} to ${dest}:`, err);
  process.exit(1);
}

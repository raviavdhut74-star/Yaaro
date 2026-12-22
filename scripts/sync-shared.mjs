// Copies yaaro/shared (API client + translations) into web/src/shared and mobile/src/shared.
// Metro (React Native) and Vite cannot import files outside their own folder, so we keep real copies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'shared');
for (const target of ['web/src/shared', 'mobile/src/shared']) {
  const dest = path.join(root, target);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true });
  console.log('synced shared ->', target);
}

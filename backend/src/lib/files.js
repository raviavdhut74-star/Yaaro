import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { one } from '../db/mysql.js';
import { col } from '../db/mongo.js';

/** Our own uploads are the only media a post / story / message / avatar may point to. */
const PREFIXES = [config.publicUrl + '/uploads/', '/uploads/', ...config.mediaOrigins.map((o) => o.replace(/\/$/, '') + '/')];
export const validMediaUrl = (u) => typeof u === 'string' && u.length <= 500 && !u.includes('..') && PREFIXES.some((p) => u.startsWith(p));

const relOf = (url) => {
  const i = String(url || '').indexOf('/uploads/');
  if (i < 0 || !(url.startsWith(config.publicUrl + '/uploads/') || url.startsWith('/uploads/'))) return null;
  const rel = decodeURIComponent(url.slice(i + '/uploads/'.length).split('?')[0]);
  const full = path.resolve(config.uploadDir, rel);
  return full.startsWith(config.uploadDir + path.sep) ? full : null;
};

/** Delete uploaded files that nothing refers to any more (post / story / avatar / chat message). */
export async function releaseUploads(urls) {
  for (const url of new Set((urls || []).filter(Boolean))) {
    try {
      const full = relOf(url);
      if (!full) continue;
      const [a, b, c, m] = await Promise.all([
        one('SELECT 1 AS x FROM posts WHERE url = ? LIMIT 1', [url]),
        one('SELECT 1 AS x FROM stories WHERE url = ? LIMIT 1', [url]),
        one('SELECT 1 AS x FROM users WHERE avatar_url = ? LIMIT 1', [url]),
        col.messages.findOne({ url }, { projection: { _id: 1 } }),
      ]);
      if (!a && !b && !c && !m) await fs.promises.unlink(full).catch(() => {});
    } catch (e) {
      console.error('releaseUploads', e.message);
    }
  }
}

import fs from 'node:fs';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { initMysql, pool, q } from './db/mysql.js';
import { initMongo, closeMongo, col } from './db/mongo.js';
import { errorHandler } from './lib/http.js';
import { rateLimit } from './lib/rateLimit.js';
import { releaseUploads } from './lib/files.js';
import { attachSocket } from './socket.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import contentRoutes from './routes/content.js';
import socialRoutes from './routes/social.js';
import chatRoutes from './routes/chat.js';
import uploadRoutes from './routes/upload.js';
import adminRoutes from './routes/admin.js';

process.on('unhandledRejection', (e) => console.error('unhandledRejection', e));

await initMysql();
await initMongo();
fs.mkdirSync(config.uploadDir, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.corsOrigin.includes('*') ? true : config.corsOrigin }));
app.use(express.json({ limit: '1mb' }));

// uploaded photos / videos / voice notes. nosniff keeps them from ever being run as pages
app.use('/uploads', express.static(config.uploadDir, {
  maxAge: '7d',
  dotfiles: 'deny',
  index: false,
  setHeaders(res) { res.setHeader('X-Content-Type-Options', 'nosniff'); },
}));

app.get('/api/health', async (_req, res) => {
  try {
    await q('SELECT 1');
    await col.presence.findOne({ _id: 'health' });
    res.json({ ok: true, app: 'yaaro' });
  } catch (e) {
    console.error('health', e.message);
    res.status(503).json({ ok: false });
  }
});

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 3000 })); // generous per-IP ceiling (mobile networks share IPs)
app.use('/api/auth', rateLimit({ max: 40 }), authRoutes); // login / register / reset are rate limited
app.use('/api', uploadRoutes);
app.use('/api', adminRoutes);
app.use('/api', userRoutes);
app.use('/api', contentRoutes);
app.use('/api', socialRoutes);
app.use('/api', chatRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));
app.use(errorHandler);

const server = http.createServer(app);
attachSocket(server);
server.listen(config.port, () => console.log(`🌸 Yaaro API ready on http://localhost:${config.port}`));

/* ---------- housekeeping (hourly) ---------- */
async function cleanup() {
  try {
    // stories are only shown for 24 hours; keep them one more day, then remove the rows and the files
    const old = await q('SELECT id, url FROM stories WHERE created_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 48 HOUR) LIMIT 500');
    if (old.length) {
      await q('DELETE FROM stories WHERE id IN (?)', [old.map((s) => s.id)]);
      await releaseUploads(old.map((s) => s.url));
    }
    await q('DELETE FROM password_resets WHERE expires_at < UTC_TIMESTAMP(3)');
    await q('DELETE FROM notifications WHERE created_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 90 DAY)');
  } catch (e) {
    console.error('cleanup', e.message);
  }
}
const cleanupTimer = setInterval(cleanup, 60 * 60 * 1000);
cleanupTimer.unref();
setTimeout(cleanup, 30 * 1000).unref();

/* ---------- graceful shutdown (docker stop / deploys) ---------- */
let closing = false;
async function shutdown(sig) {
  if (closing) return;
  closing = true;
  console.log(`${sig}: shutting down`);
  setTimeout(() => process.exit(1), 10000).unref();
  server.close();
  await pool.end().catch(() => {});
  await closeMongo().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

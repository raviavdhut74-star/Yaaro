// Moderation API for the people listed in ADMIN_USERNAMES. Use it with curl or any HTTP client (see README → Moderation).
import { Router } from 'express';
import { q, one } from '../db/mysql.js';
import { wrap, bad, notFound } from '../lib/http.js';
import { requireAuth, requireAdmin, forgetAuth } from '../lib/auth.js';
import { kick } from '../lib/realtime.js';
import { releaseUploads } from '../lib/files.js';

const r = Router();
r.use('/admin', requireAuth, requireAdmin);

// newest reports first, each with a preview of what was reported
r.get('/admin/reports', wrap(async (req, res) => {
  const rows = await q(
    `SELECT r.id, r.type, r.target_id, r.target_uid, r.reason, r.created_at, ub.username AS by_username, ut.username AS target_username, ut.banned AS target_banned
     FROM reports r JOIN users ub ON ub.id = r.by_id LEFT JOIN users ut ON ut.id = r.target_uid
     ORDER BY r.created_at DESC LIMIT 100`);
  const out = [];
  for (const x of rows) {
    let preview = null;
    if (x.type === 'post' || x.type === 'reel') preview = await one('SELECT id, kind, url, caption FROM posts WHERE id = ?', [x.target_id]);
    else if (x.type === 'user') preview = await one('SELECT id, username, name, bio FROM users WHERE id = ?', [x.target_id]);
    else if (x.type === 'comment') preview = await one('SELECT id, text FROM comments WHERE id = ?', [x.target_id]);
    out.push({ id: x.id, type: x.type, reason: x.reason, targetId: x.target_id, targetUser: x.target_username, targetBanned: !!x.target_banned, reportedBy: x.by_username, createdAt: x.created_at, preview });
  }
  res.json({ reports: out });
}));

// dismiss a report (nothing wrong found)
r.delete('/admin/reports/:id', wrap(async (req, res) => {
  await q('DELETE FROM reports WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
}));

// remove a post / reel
r.delete('/admin/posts/:id', wrap(async (req, res) => {
  const p = await one('SELECT url FROM posts WHERE id = ?', [req.params.id]);
  if (!p) throw notFound();
  await q('DELETE FROM posts WHERE id = ?', [req.params.id]);
  await q("DELETE FROM reports WHERE type IN ('post','reel') AND target_id = ?", [req.params.id]);
  releaseUploads([p.url]);
  res.json({ ok: true });
}));

r.delete('/admin/comments/:id', wrap(async (req, res) => {
  await q('DELETE FROM comments WHERE id = ?', [req.params.id]);
  await q("DELETE FROM reports WHERE type = 'comment' AND target_id = ?", [req.params.id]);
  res.json({ ok: true });
}));

// ban / unban an account: body { "banned": true }
r.post('/admin/users/:id/ban', wrap(async (req, res) => {
  const banned = !!(req.body && req.body.banned);
  const u = await one('SELECT id, username FROM users WHERE id = ?', [req.params.id]);
  if (!u) throw notFound();
  if (u.id === req.me) throw bad('self');
  await q('UPDATE users SET banned = ? WHERE id = ?', [banned ? 1 : 0, u.id]);
  forgetAuth(u.id);
  if (banned) kick(u.id);
  res.json({ ok: true, username: u.username, banned });
}));

export default r;

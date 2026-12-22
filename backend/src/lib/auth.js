import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { one } from '../db/mysql.js';
import { HttpError } from './http.js';
import { createLimiter } from './rateLimit.js';

export const signToken = (id) => jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: config.jwtExpires });

// small cache so that checking "is this user banned / did the password change" is not a DB hit on every request
const cache = new Map();
const TTL = 15 * 1000;
export const forgetAuth = (id) => cache.delete(id);

/** { username, banned, pw } for a user id, or null when the account does not exist (any more). */
export async function authState(id) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL) return hit.state;
  const row = await one('SELECT username, banned, UNIX_TIMESTAMP(pw_changed_at) AS pw FROM users WHERE id = ?', [id]);
  const state = row ? { username: row.username, banned: !!row.banned, pw: row.pw ? Math.floor(Number(row.pw)) : 0 } : null;
  if (cache.size > 5000) cache.clear();
  cache.set(id, { at: Date.now(), state });
  return state;
}

/** Verify a JWT and make sure the account still exists, is not banned and the token is newer than the last password change. Returns the user id. */
export async function checkToken(token) {
  let p;
  try { p = jwt.verify(token, config.jwtSecret); } catch { throw new HttpError(401, 'unauthorized'); }
  const st = await authState(p.sub);
  if (!st || st.banned || (st.pw && p.iat < st.pw)) throw new HttpError(401, 'unauthorized');
  return p.sub;
}

// writes (POST / PATCH / DELETE) per signed-in user
const allowWrite = createLimiter({ windowMs: 15 * 60 * 1000, max: 600 });

export async function requireAuth(req, _res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) throw new HttpError(401, 'unauthorized');
    req.me = await checkToken(token);
    if (req.method !== 'GET' && !allowWrite(req.me)) throw new HttpError(429, 'too_many_requests');
    next();
  } catch (e) {
    next(e);
  }
}

/** Use after requireAuth. Admins are the usernames listed in ADMIN_USERNAMES. */
export async function requireAdmin(req, _res, next) {
  try {
    const st = await authState(req.me);
    if (!st || !config.admins.includes(st.username)) throw new HttpError(403, 'forbidden');
    next();
  } catch (e) {
    next(e);
  }
}

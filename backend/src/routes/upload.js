import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../lib/auth.js';
import { uid } from '../lib/helpers.js';
import { bad, wrap } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { config } from '../config.js';

const r = Router();
r.use(requireAuth);
r.use('/upload', rateLimit({ windowMs: 60 * 60 * 1000, max: 120, key: (req) => req.me })); // 120 uploads / hour / user

// Only these kinds of files are accepted (nothing a browser could run as a page or script).
const ALLOWED = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif', '.avif',
  '.mp4', '.mov', '.m4v', '.webm', '.3gp',
  '.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav',
  '.pdf', '.txt', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip',
]);
// phones sometimes send a file without a usable extension; fall back to its MIME type
const BY_MIME = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif', 'image/avif': '.avif',
  'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm', 'video/3gpp': '.3gp',
  'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/aac': '.aac', 'audio/ogg': '.ogg', 'audio/webm': '.webm', 'audio/wav': '.wav', 'audio/x-m4a': '.m4a', 'audio/3gpp': '.3gp',
  'application/pdf': '.pdf', 'text/plain': '.txt',
};
const extOf = (file) => {
  const e = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED.has(e)) return e;
  const m = BY_MIME[String(file.mimetype || '').split(';')[0].toLowerCase()];
  return m || null;
};

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const d = path.join(config.uploadDir, new Date().toISOString().slice(0, 7));
    fs.mkdirSync(d, { recursive: true });
    cb(null, d);
  },
  filename(req, file, cb) { cb(null, uid() + extOf(file)); },
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) { cb(extOf(file) ? null : bad('file_type_not_allowed'), !!extOf(file)); },
});

r.post('/upload', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw bad('no_file');
  const rel = path.relative(config.uploadDir, req.file.path).split(path.sep).join('/');
  const mime = req.file.mimetype || '';
  const kind = mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : 'file';
  res.status(201).json({ url: `${config.publicUrl}/uploads/${rel}`, kind, fileName: req.file.originalname, size: req.file.size });
}));

export default r;

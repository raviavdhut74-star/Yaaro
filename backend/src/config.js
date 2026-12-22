import 'dotenv/config';
import path from 'node:path';

const env = process.env;
const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

export const config = {
  env: env.NODE_ENV || 'development',
  port: Number(env.PORT || 4000),
  jwtSecret: env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpires: '30d',
  corsOrigin: list(env.CORS_ORIGIN || '*'),
  publicUrl: (env.PUBLIC_URL || `http://localhost:${env.PORT || 4000}`).replace(/\/$/, ''),
  appUrl: (env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  mysql: {
    host: env.MYSQL_HOST || '127.0.0.1',
    port: Number(env.MYSQL_PORT || 3306),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD || '',
    database: env.MYSQL_DATABASE || 'yaaro',
    // MySQL 8+ uses caching_sha2_password; without TLS the driver needs this switch (fine on a private docker network)
    allowPublicKeyRetrieval: env.MYSQL_ALLOW_PUBLIC_KEY === 'true',
    ssl: env.MYSQL_SSL === 'true' ? { rejectUnauthorized: env.MYSQL_SSL_REJECT_UNAUTHORIZED !== 'false' } : undefined,
  },
  mongoUrl: env.MONGO_URL || 'mongodb://127.0.0.1:27017',
  mongoDb: env.MONGO_DB || 'yaaro',
  uploadDir: path.resolve(env.UPLOAD_DIR || './uploads'),
  maxUploadMb: Number(env.MAX_UPLOAD_MB || 100),
  // extra origins whose media may be linked from posts (e.g. an S3 / CDN bucket you serve uploads from)
  mediaOrigins: list(env.MEDIA_ORIGINS),
  // usernames allowed to use /api/admin (moderation)
  admins: list(env.ADMIN_USERNAMES).map((s) => s.toLowerCase().replace(/^@/, '')),
  smtp: { host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), user: env.SMTP_USER, pass: env.SMTP_PASS, from: env.MAIL_FROM || 'Yaaro <no-reply@yaaro.app>' },
  ice: {
    stun: list(env.STUN_URLS || 'stun:stun.l.google.com:19302'),
    turnUrl: env.TURN_URL || '',
    turnUser: env.TURN_USER || '',
    turnPass: env.TURN_PASS || '',
  },
};

if (config.env === 'production') {
  if (config.jwtSecret === 'dev-secret-change-me' || config.jwtSecret === 'change-me-please' || config.jwtSecret.length < 24) {
    throw new Error('Set a long random JWT_SECRET in production (openssl rand -hex 32)');
  }
  if (config.corsOrigin.includes('*')) console.warn('⚠️  CORS_ORIGIN is * in production. Set it to your website address.');
}

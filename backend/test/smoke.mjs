// End-to-end smoke test. Needs the API running (default http://localhost:4000) with MySQL + MongoDB.
//   npm run test:smoke
import { io } from 'socket.io-client';

const API = process.env.API_URL || 'http://localhost:4000';
const run = Date.now().toString(36);
let passed = 0, failed = 0;

async function call(method, path, { token, body, raw } = {}) {
  const res = await fetch(API + '/api' + path, {
    method,
    headers: { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const data = raw ? res : await res.json().catch(() => ({}));
  return { status: res.status, data };
}
const ok = (name, cond, extra = '') => { if (cond) { passed++; console.log('  ✓', name); } else { failed++; console.log('  ✗', name, extra); } };
const section = (s) => console.log('\n' + s);

async function reg(tag) {
  const r = await call('POST', '/auth/register', { body: { email: `${tag}${run}@t.test`, password: 'pass1234', name: 'User ' + tag, username: `${tag}${run}`.slice(0, 20), lang: 'en' } });
  return { ...r.data, status: r.status };
}

section('auth');
const a = await reg('alice'), b = await reg('bob'), c = await reg('carol');
ok('register alice/bob/carol', a.token && b.token && c.token, JSON.stringify(a));
ok('duplicate register is rejected', (await call('POST', '/auth/register', { body: { email: `alice${run}@t.test`, password: 'pass1234', name: 'x', username: 'zzzz' + run } })).status === 409);
ok('weak password rejected', (await call('POST', '/auth/register', { body: { email: `w${run}@t.test`, password: '1', name: 'x', username: 'wwww' + run } })).status === 400);
ok('login with username', (await call('POST', '/auth/login', { body: { identifier: a.user.username, password: 'pass1234' } })).data.token);
ok('login with email', (await call('POST', '/auth/login', { body: { identifier: `alice${run}@t.test`, password: 'pass1234' } })).data.token);
ok('wrong password rejected', (await call('POST', '/auth/login', { body: { identifier: a.user.username, password: 'nope' } })).status === 401);
ok('/me works with token, 401 without', (await call('GET', '/auth/me', { token: a.token })).status === 200 && (await call('GET', '/auth/me')).status === 401);

section('profile / users');
ok('patch profile', (await call('PATCH', '/me', { token: a.token, body: { bio: 'hello', name: 'Alice A' } })).data.user.bio === 'hello');
ok('search users', (await call('GET', '/users?q=' + b.user.username, { token: a.token })).data.users.some((u) => u.id === b.user.id));
ok('get profile', (await call('GET', '/users/' + b.user.id, { token: a.token })).data.user.id === b.user.id);

section('follow');
ok('alice follows bob', (await call('POST', '/follow/' + b.user.id, { token: a.token })).data.status === 'following');
ok('alice cannot follow herself', (await call('POST', '/follow/' + a.user.id, { token: a.token })).status === 400);
ok('bob got a follow notification', (await call('GET', '/notifications', { token: b.token })).data.notifications.some((n) => n.type === 'follow'));
await call('PATCH', '/me', { token: c.token, body: { isPrivate: true } });
ok('follow private -> requested', (await call('POST', '/follow/' + c.user.id, { token: a.token })).data.status === 'requested');
ok('private posts locked for non-follower', (await call('GET', '/users/' + c.user.id + '/posts', { token: b.token })).data.locked === true);
ok('carol accepts request', (await call('POST', '/follow-requests/' + a.user.id + '/accept', { token: c.token })).data.ok);

section('posts');
const p = await call('POST', '/posts', { token: b.token, body: { url: '/uploads/x.jpg', kind: 'image', caption: 'Hi #pune @' + a.user.username } });
ok('create post', p.status === 201, JSON.stringify(p.data));
const pid = p.data.post && p.data.post.id;
ok('bad url rejected', (await call('POST', '/posts', { token: b.token, body: { url: 'javascript:alert(1)', kind: 'image' } })).status === 400);
ok('alice sees bob post in feed', (await call('GET', '/feed', { token: a.token })).data.posts.some((x) => x.id === pid));
ok('mention notification', (await call('GET', '/notifications', { token: a.token })).data.notifications.some((n) => n.type === 'mention'));
ok('hashtag page', (await call('GET', '/tags/pune', { token: a.token })).data.posts.length === 1);
ok('trending', (await call('GET', '/trending', { token: a.token })).data.tags.some((t) => t.tag === 'pune'));
ok('like', (await call('POST', `/posts/${pid}/like`, { token: a.token })).data.likes === 1);
ok('unlike', (await call('POST', `/posts/${pid}/like`, { token: a.token })).data.likes === 0);
ok('save', (await call('POST', `/posts/${pid}/save`, { token: a.token })).data.saved === true);
ok('saved list', (await call('GET', '/saved', { token: a.token })).data.posts.length === 1);
const cm = await call('POST', `/posts/${pid}/comments`, { token: a.token, body: { text: 'nice' } });
ok('comment', cm.status === 201);
ok('reply', (await call('POST', `/posts/${pid}/comments`, { token: b.token, body: { text: 'thanks', parentId: cm.data.id } })).status === 201);
ok('list comments', (await call('GET', `/posts/${pid}/comments`, { token: a.token })).data.comments.length === 2);
ok('only owner can edit', (await call('PATCH', `/posts/${pid}`, { token: a.token, body: { caption: 'x' } })).status === 403);
ok('edit caption', (await call('PATCH', `/posts/${pid}`, { token: b.token, body: { caption: 'Edited #mumbai' } })).data.post.caption === 'Edited #mumbai');
ok('pin', (await call('POST', `/posts/${pid}/pin`, { token: b.token })).data.pinned === true);
ok('reel needs video', (await call('POST', '/posts', { token: b.token, body: { url: '/uploads/x.jpg', kind: 'image', reel: true } })).status === 400);
const reel = await call('POST', '/posts', { token: b.token, body: { url: '/uploads/x.mp4', kind: 'video', reel: true, caption: 'reel' } });
ok('reel + reels list', reel.status === 201 && (await call('GET', '/reels', { token: a.token })).data.posts.some((x) => x.id === reel.data.post.id));

section('stories');
ok('create story', (await call('POST', '/stories', { token: b.token, body: { url: '/uploads/s.jpg', kind: 'image' } })).status === 201);
ok('alice sees story', (await call('GET', '/stories', { token: a.token })).data.stories.length === 1);

section('chat (REST + realtime)');
const sock = io(API, { auth: { token: b.token }, transports: ['websocket'] });
const got = [];
sock.on('message:new', (m) => got.push(m));
await new Promise((r) => sock.on('connect', r));
const m1 = await call('POST', `/chats/${b.user.id}/messages`, { token: a.token, body: { text: 'hey bob' } });
ok('send message', m1.status === 201, JSON.stringify(m1.data));
await new Promise((r) => setTimeout(r, 400));
ok('bob received realtime message', got.length === 1);
ok('chat list shows unread', (await call('GET', '/chats', { token: b.token })).data.chats.find((x) => x.user.id === a.user.id)?.unread === 1);
ok('read marks read', (await call('POST', `/chats/${a.user.id}/read`, { token: b.token })).data.ok && (await call('GET', '/chats', { token: b.token })).data.chats.find((x) => x.user.id === a.user.id)?.unread === 0);
ok('stranger cannot chat', (await call('POST', `/chats/${b.user.id}/messages`, { token: (await reg('dave')).token, body: { text: 'x' } })).status === 403);
const mid = m1.data.message.id;
ok('edit message', (await call('PATCH', '/messages/' + mid, { token: a.token, body: { text: 'hey bob!' } })).data.message.edited === true);
ok('react', (await call('POST', `/messages/${mid}/react`, { token: b.token, body: {} })).data.message.reactions[b.user.id]);
ok('pin message', (await call('PATCH', '/messages/' + mid, { token: b.token, body: { pinned: true } })).data.message.pinned === true);
const snap = await call('POST', `/chats/${b.user.id}/messages`, { token: a.token, body: { type: 'snap', url: '/uploads/snap.jpg' } });
ok('snap hides url', snap.data.message.url === null);
const sid = snap.data.message.id;
const [o1, o2] = await Promise.all([call('POST', `/messages/${sid}/open`, { token: b.token }), call('POST', `/messages/${sid}/open`, { token: b.token })]);
ok('snap can be opened only once (even in parallel)', [o1, o2].filter((x) => x.status === 200).length === 1, `${o1.status} ${o2.status}`);
ok('delete own message', (await call('DELETE', '/messages/' + mid, { token: a.token })).data.ok);
ok('ice servers', (await call('GET', '/ice', { token: a.token })).data.iceServers.length >= 1);

section('block / report');
ok('report', (await call('POST', '/reports', { token: a.token, body: { type: 'post', targetId: pid, targetUid: b.user.id, reason: 'spam' } })).status === 201);
ok('bob blocks alice', (await call('POST', '/blocks/' + a.user.id, { token: b.token })).data.ok);
ok('alice cannot message after block', (await call('POST', `/chats/${b.user.id}/messages`, { token: a.token, body: { text: 'x' } })).status === 403);
ok('alice cannot see bob profile', (await call('GET', '/users/' + b.user.id, { token: a.token })).status === 404);
ok('alice cannot see bob feed posts', !(await call('GET', '/feed', { token: a.token })).data.posts.some((x) => x.uid === b.user.id));

section('misc');
ok('export data', (await call('GET', '/me/export', { token: a.token })).data.user.id === a.user.id);
ok('forgot password', (await call('POST', '/auth/forgot', { body: { identifier: a.user.username } })).data.ok);
ok('deactivate', (await call('POST', '/me/deactivate', { token: c.token })).data.ok);
ok('unknown api route -> 404 json', (await call('GET', '/nope', { token: a.token })).status === 404);
ok('delete post', (await call('DELETE', '/posts/' + pid, { token: b.token })).data.ok);

section('uploads');
const up = async (name, type, bytes = 'hello', token = a.token) => {
  const fd = new FormData();
  fd.append('file', new Blob([bytes], { type }), name);
  return call('POST', '/upload', { token, body: fd });
};
const okUp = await up('photo.png', 'image/png');
ok('png upload accepted', okUp.status === 201 && okUp.data.url.endsWith('.png'), JSON.stringify(okUp.data));
ok('html upload blocked', (await up('evil.html', 'text/html')).status === 400);
ok('svg upload blocked', (await up('evil.svg', 'image/svg+xml')).status === 400);
ok('exe upload blocked', (await up('evil.exe', 'application/octet-stream')).status === 400);
ok('file without extension gets one from its MIME type', (await up('IMG_0001', 'image/jpeg')).data.url?.endsWith('.jpg'));
ok('upload needs login', (await up('x.png', 'image/png', 'x', null)).status === 401);
const served = await fetch(okUp.data.url);
ok('uploaded file is served with nosniff', served.status === 200 && served.headers.get('x-content-type-options') === 'nosniff');
ok('external image url cannot be used for a post', (await call('POST', '/posts', { token: a.token, body: { url: 'https://evil.example/x.jpg', kind: 'image' } })).status === 400);
const real = await call('POST', '/posts', { token: a.token, body: { url: okUp.data.url, kind: 'image', caption: 'real file' } });
ok('post with own upload', real.status === 201);
await call('DELETE', '/posts/' + real.data.post.id, { token: a.token });
await new Promise((r) => setTimeout(r, 500));
ok('deleting the post removes the file', (await fetch(okUp.data.url)).status === 404);

section('admin + moderation');
let adm = await call('POST', '/auth/register', { body: { email: 'admin@t.test', password: 'adminpass1', name: 'Admin', username: 'yaaroadmin' } });
if (adm.status !== 201) adm = await call('POST', '/auth/login', { body: { identifier: 'yaaroadmin', password: 'adminpass1' } });
ok('admin account ready', !!adm.data.token);
ok('normal user is not admin', (await call('GET', '/admin/reports', { token: a.token })).status === 403);
const reps = await call('GET', '/admin/reports', { token: adm.data.token });
ok('admin sees reports', reps.status === 200 && reps.data.reports.length >= 1);
const victim = await reg('victim');
ok('admin bans user', (await call('POST', `/admin/users/${victim.user.id}/ban`, { token: adm.data.token, body: { banned: true } })).data.banned === true);
ok('banned token stops working', (await call('GET', '/auth/me', { token: victim.token })).status === 401);
ok('banned user cannot log in', (await call('POST', '/auth/login', { body: { identifier: victim.user.username, password: 'pass1234' } })).status === 403);
await call('POST', `/admin/users/${victim.user.id}/ban`, { token: adm.data.token, body: { banned: false } });
ok('unbanned user can log in again', (await call('POST', '/auth/login', { body: { identifier: victim.user.username, password: 'pass1234' } })).status === 200);

section('password reset + account deletion');
const eve = await reg('eve');
const fg = await call('POST', '/auth/forgot', { body: { identifier: eve.user.username } });
ok('forgot ok', fg.data.ok);
const nope = await call('POST', '/auth/reset', { body: { token: 'bad', password: 'newpass123' } });
ok('bad reset token rejected', nope.status === 400);
ok('short password rejected on register (needs 8)', (await call('POST', '/auth/register', { body: { email: `s${run}@t.test`, password: '1234567', name: 'x', username: 'short' + run } })).status === 400);
const del = await reg('frank');
await call('POST', '/follow/' + a.user.id, { token: del.token });
await call('POST', '/posts', { token: del.token, body: { url: '/uploads/x.jpg', kind: 'image', caption: 'bye' } });
ok('delete account needs the right password', (await call('DELETE', '/me', { token: del.token, body: { password: 'wrong' } })).status === 401);
ok('delete account', (await call('DELETE', '/me', { token: del.token, body: { password: 'pass1234' } })).data.ok);
ok('deleted account token stops working', (await call('GET', '/auth/me', { token: del.token })).status === 401);
ok('deleted account cannot log in', (await call('POST', '/auth/login', { body: { identifier: del.user.username, password: 'pass1234' } })).status === 404);
ok('health check', (await call('GET', '/health')).data.ok === true);

section('calls + typing + presence (socket.io)');
const sa = io(API, { auth: { token: a.token }, transports: ['websocket'] });
const sb = io(API, { auth: { token: b.token }, transports: ['websocket'] });
const ev = (sk, name) => new Promise((res) => sk.once(name, res));
await Promise.all([new Promise((r) => sa.on('connect', r)), new Promise((r) => sb.on('connect', r))]);
// alice and bob must be able to chat again: bob blocked alice earlier in this run, so use a fresh pair
const x = await reg('xena'), y = await reg('yuri');
await call('POST', '/follow/' + y.user.id, { token: x.token });
sa.close(); sb.close();
const sx = io(API, { auth: { token: x.token }, transports: ['websocket'] });
const sy = io(API, { auth: { token: y.token }, transports: ['websocket'] });
await Promise.all([new Promise((r) => sx.on('connect', r)), new Promise((r) => sy.on('connect', r))]);
const incoming = ev(sy, 'call:incoming');
const inv = await new Promise((r) => sx.emit('call:invite', { to: y.user.id, video: true, offer: { type: 'offer', sdp: 'x' } }, r));
ok('call invite accepted', !!inv.callId, JSON.stringify(inv));
const inc = await incoming;
ok('callee receives incoming call with offer', inc.callId === inv.callId && inc.video === true && inc.offer.sdp === 'x');
const busy = await new Promise((r) => sx.emit('call:invite', { to: y.user.id, video: false, offer: { type: 'offer', sdp: 'x' } }, r));
ok('second call while busy is refused', busy.error === 'busy');
const answered = ev(sx, 'call:answered');
await new Promise((r) => sy.emit('call:answer', { callId: inv.callId, answer: { type: 'answer', sdp: 'y' } }, r));
ok('caller receives answer', (await answered).answer.sdp === 'y');
const ice = ev(sy, 'call:ice');
sx.emit('call:ice', { callId: inv.callId, candidate: { candidate: 'c1' } });
ok('ICE candidate relayed', (await ice).candidate.candidate === 'c1');
const ended = ev(sx, 'call:ended');
sy.emit('call:end', { callId: inv.callId });
ok('call ended for both sides', (await ended).callId === inv.callId);
ok('call history saved', (await call('GET', '/calls', { token: x.token })).data.calls[0].status === 'ended');
const typing = ev(sy, 'typing');
sx.emit('typing', { to: y.user.id, typing: true });
ok('typing indicator', (await typing).from === x.user.id);
const pres = await new Promise((r) => sy.emit('presence:watch', { userId: x.user.id }, r));
ok('presence: online', pres.online === true);
const stranger = await reg('zed');
const sz = io(API, { auth: { token: stranger.token }, transports: ['websocket'] });
await new Promise((r) => sz.on('connect', r));
ok('stranger cannot call', (await new Promise((r) => sz.emit('call:invite', { to: y.user.id, video: false, offer: { type: 'offer', sdp: 'x' } }, r))).error === 'cannot_chat');
const badSock = io(API, { auth: { token: 'garbage' }, transports: ['websocket'], reconnection: false });
ok('socket with bad token is refused', await new Promise((r) => { badSock.on('connect_error', () => r(true)); badSock.on('connect', () => r(false)); }));
[sx, sy, sz, badSock].forEach((k) => k.close());

sock.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

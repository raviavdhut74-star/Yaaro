// API client shared by the web app and the React Native app.
// createApi({ baseUrl, getToken, onUnauthorized }) -> object with one function per endpoint.
export class ApiError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

export function createApi({ baseUrl, getToken, onUnauthorized }) {
  const base = baseUrl.replace(/\/$/, '');

  async function req(method, path, body, isForm) {
    const headers = {};
    const token = getToken && getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(base + '/api' + path, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
    } catch {
      throw new ApiError(0, 'network');
    }
    let data = null;
    try { data = await res.json(); } catch { /* empty body */ }
    if (!res.ok) {
      const code = (data && data.error) || 'server_error';
      if (res.status === 401 && token && onUnauthorized) onUnauthorized();
      throw new ApiError(res.status, code);
    }
    return data;
  }
  const get = (p) => req('GET', p);
  const post = (p, b) => req('POST', p, b || {});
  const patch = (p, b) => req('PATCH', p, b || {});
  const del = (p) => req('DELETE', p);
  const qs = (o) => {
    const s = Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');
    return s ? '?' + s : '';
  };

  return {
    base,
    abs: (u) => (!u ? '' : /^https?:\/\//.test(u) ? u : base + u),

    // auth
    register: (b) => post('/auth/register', b),
    login: (identifier, password) => post('/auth/login', { identifier, password }),
    forgot: (identifier) => post('/auth/forgot', { identifier }),
    reset: (token, password) => post('/auth/reset', { token, password }),
    me: () => get('/auth/me'),
    updateMe: (b) => patch('/me', b),
    deactivate: () => post('/me/deactivate'),
    deleteAccount: (password) => req('DELETE', '/me', { password }),
    exportData: () => get('/me/export'),

    // users / social graph
    users: (q) => get('/users' + qs({ q })),
    user: (id) => get('/users/' + id),
    userPosts: (id, reels) => get('/users/' + id + '/posts' + qs({ reels: reels ? 1 : undefined })),
    follows: () => get('/follows'),
    follow: (id) => post('/follow/' + id),
    unfollow: (id) => del('/follow/' + id),
    removeFollower: (id) => del('/followers/' + id),
    followers: (id) => get('/users/' + id + '/followers'),
    following: (id) => get('/users/' + id + '/following'),
    followRequests: () => get('/follow-requests'),
    acceptRequest: (id) => post('/follow-requests/' + id + '/accept'),
    declineRequest: (id) => del('/follow-requests/' + id),
    blocks: () => get('/blocks'),
    block: (id) => post('/blocks/' + id),
    unblock: (id) => del('/blocks/' + id),
    relations: () => get('/relations'),
    toggleRelation: (kind, id) => post('/relations/' + kind + '/' + id),

    // content
    feed: (before) => get('/feed' + qs({ before })),
    reels: (before) => get('/reels' + qs({ before })),
    tag: (t) => get('/tags/' + encodeURIComponent(t)),
    createPost: (b) => post('/posts', b),
    deletePost: (id) => del('/posts/' + id),
    editPost: (id, caption) => patch('/posts/' + id, { caption }),
    pinPost: (id) => post('/posts/' + id + '/pin'),
    trending: () => get('/trending'),
    likePost: (id) => post('/posts/' + id + '/like'),
    savePost: (id) => post('/posts/' + id + '/save'),
    saved: () => get('/saved'),
    comments: (id) => get('/posts/' + id + '/comments'),
    addComment: (id, text, parentId) => post('/posts/' + id + '/comments', { text, parentId }),
    deleteComment: (id) => del('/comments/' + id),
    likeComment: (id) => post('/comments/' + id + '/like'),
    stories: () => get('/stories'),
    addStory: (b) => post('/stories', b),
    seeStory: (id) => post('/stories/' + id + '/seen'),
    deleteStory: (id) => del('/stories/' + id),

    // activity, history, reports
    notifications: () => get('/notifications'),
    readNotifications: () => post('/notifications/read'),
    history: () => get('/history'),
    addHistory: (b) => post('/history', b),
    deleteHistory: (id) => del('/history/' + id),
    clearHistory: () => del('/history'),
    report: (b) => post('/reports', b),

    // chat
    chats: () => get('/chats'),
    messages: (peer) => get('/chats/' + peer + '/messages'),
    sendMessage: (peer, b) => post('/chats/' + peer + '/messages', b),
    markRead: (peer) => post('/chats/' + peer + '/read'),
    editMessage: (id, text) => patch('/messages/' + id, { text }),
    pinMessage: (id, pinned) => patch('/messages/' + id, { pinned }),
    deleteMessage: (id) => del('/messages/' + id),
    deleteMyMessages: (peer) => del('/chats/' + peer + '/mine'),
    react: (id, emoji) => post('/messages/' + id + '/react', { emoji }),
    openSnap: (id) => post('/messages/' + id + '/open'),
    calls: () => get('/calls'),
    ice: () => get('/ice'),

    /** file: a browser File/Blob, or on React Native { uri, name, type } */
    async upload(file, name) {
      const fd = new FormData();
      if (file && file.uri) fd.append('file', { uri: file.uri, name: file.name || name || 'file', type: file.type || 'application/octet-stream' });
      else fd.append('file', file, name || file.name || 'file');
      return req('POST', '/upload', fd, true);
    },
  };
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { createApi } from './shared/api.js';
import { makeT, detectLang, isLang, localeOf } from './shared/i18n/index.js';
import { API_URL } from './config.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const THEMES = {
  royal: { n: 'Royal Gold', a: '#f5b82e', b: '#00d5e6' },
  neon: { n: 'Neon', a: '#ff5f7e', b: '#6f5bff' },
  mint: { n: 'Mint', a: '#19d3a2', b: '#1e9bff' },
  amber: { n: 'Amber', a: '#ffb02e', b: '#ff4f3c' },
  sky: { n: 'Sky', a: '#38c9ff', b: '#6a5cff' },
  rose: { n: 'Rose', a: '#ff4d8d', b: '#ff9a5c' },
};

export function AppProvider({ children }) {
  useState(() => { if (!ls.get('yaaro_brand')) { ls.set('yaaro_brand', '1'); ls.set('yaaro_theme', 'royal'); ls.set('yaaro_dark', '1'); } });
  /* ---------- language ---------- */
  const [lang, setLangState] = useState(() => {
    const saved = ls.get('yaaro_lang');
    return isLang(saved) ? saved : detectLang(navigator.languages || [navigator.language]);
  });
  const t = useMemo(() => makeT(lang), [lang]);
  const locale = localeOf(lang);
  useEffect(() => { document.documentElement.lang = lang; document.title = t('appName') + ' · ' + (lang === 'en' ? 'यारो' : 'Yaaro'); }, [lang, t]);

  /* ---------- theme ---------- */
  const [themeKey, setThemeKeyState] = useState(() => (THEMES[ls.get('yaaro_theme')] ? ls.get('yaaro_theme') : 'royal'));
  const [dark, setDarkState] = useState(() => ls.get('yaaro_dark') !== '0');
  useEffect(() => {
    const th = THEMES[themeKey];
    document.body.style.setProperty('--c1', th.a);
    document.body.style.setProperty('--c2', th.b);
    document.body.classList.toggle('dark', dark);
    document.body.classList.toggle('royal', themeKey === 'royal');
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? (themeKey === 'royal' ? '#05080f' : '#0c0720') : '#f4f1ff');
  }, [themeKey, dark]);
  const setThemeKey = (k) => { setThemeKeyState(k); ls.set('yaaro_theme', k); };
  const toggleDark = () => setDarkState((d) => { ls.set('yaaro_dark', d ? '0' : '1'); return !d; });

  /* ---------- auth + api ---------- */
  const [token, setToken] = useState(() => ls.get('yaaro_token'));
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const [me, setMe] = useState(null);
  const [booting, setBooting] = useState(!!token);

  const logout = useCallback(() => {
    ls.del('yaaro_token');
    setToken(null);
    setMe(null);
  }, []);
  const api = useMemo(() => createApi({ baseUrl: API_URL, getToken: () => tokenRef.current, onUnauthorized: logout }), [logout]);

  const setLang = useCallback((code) => {
    if (!isLang(code)) return;
    setLangState(code);
    ls.set('yaaro_lang', code);
    if (tokenRef.current) api.updateMe({ lang: code }).catch(() => {});
  }, [api]);

  const signIn = useCallback((tk, user) => {
    ls.set('yaaro_token', tk);
    tokenRef.current = tk;
    setToken(tk);
    setMe(user);
    if (user.lang && isLang(user.lang)) { setLangState(user.lang); ls.set('yaaro_lang', user.lang); }
  }, []);

  useEffect(() => {
    if (!token) { setBooting(false); return; }
    let alive = true;
    api.me().then((r) => { if (alive) { setMe(r.user); if (isLang(r.user.lang)) setLangState(r.user.lang); } }).catch(() => {}).finally(() => alive && setBooting(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // logout: आधीच्या खात्याचा डेटा पुढच्याला दिसू नये
  useEffect(() => { if (!token) { setUsers({}); setFollows([]); setBlocks([]); setRel({ close: [], muted: [], restricted: [] }); setRequests([]); setNotifs([]); } }, [token]);

  /* ---------- toast + errors ---------- */
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimer = useRef(null);
  const toast = useCallback((m) => {
    setToastMsg(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);
  const errText = useCallback((e) => {
    const code = e && (e.code === 'network' ? 'network' : e.code);
    const k = 'e_' + code;
    const s = t(k);
    return s === k ? t('failed') : s;
  }, [t]);

  /* ---------- socket ---------- */
  const [socket, setSocket] = useState(null);
  useEffect(() => {
    if (!token || !me) return undefined;
    const s = io(API_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    setSocket(s);
    return () => { s.close(); setSocket(null); };
  }, [token, me && me.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- social data ---------- */
  const [users, setUsers] = useState({});          // id -> user
  const [follows, setFollows] = useState([]);       // [{from,to}]
  const [blocks, setBlocks] = useState([]);         // users I blocked
  const [rel, setRel] = useState({ close: [], muted: [], restricted: [] });
  const [requests, setRequests] = useState([]);     // incoming follow requests (users)
  const [notifs, setNotifs] = useState([]);
  const [storyAud, setStoryAudState] = useState(() => ls.get('yaaro_aud') || 'all');
  const setStoryAud = (v) => { setStoryAudState(v); ls.set('yaaro_aud', v); };

  const refreshSocial = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const [u, f, b, r, rq, n] = await Promise.all([api.users(), api.follows(), api.blocks(), api.relations(), api.followRequests(), api.notifications()]);
      setUsers(Object.fromEntries(u.users.map((x) => [x.id, x])));
      setFollows(f.follows); setBlocks(b.users); setRel(r); setRequests(rq.requests); setNotifs(n.notifications);
    } catch { /* offline: keep old data */ }
  }, [api]);
  useEffect(() => { if (me) refreshSocial(); }, [me && me.id, refreshSocial]); // eslint-disable-line react-hooks/exhaustive-deps

  // browser push for activity while the tab is in the background
  const notifText = useCallback((n) => {
    const name = n.fromName || t('someone');
    const map = { follow: 'nFollow', request: 'nRequest', accepted: 'nAccepted', like: 'nLike', comment: 'nComment', reply: 'nReply', clike: 'nClike', mention: 'nMention' };
    return t(map[n.type] || 'nOther', { name, text: n.text || '' });
  }, [t]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNotif = (n) => {
      setNotifs((list) => [{ ...n, read: false }, ...list]);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
        navigator.serviceWorker.ready.then((r) => r.showNotification(t('appName'), { body: notifText(n), icon: '/icon-192.png', tag: 'yaaro-act' })).catch(() => {});
      }
      if (n.type === 'request' || n.type === 'follow' || n.type === 'accepted') refreshSocial();
    };
    socket.on('notif:new', onNotif);
    socket.on('social:update', refreshSocial);
    return () => { socket.off('notif:new', onNotif); socket.off('social:update', refreshSocial); };
  }, [socket, refreshSocial, notifText, t]);

  // bump() tells feeds / profiles that content changed (new post, deleted, liked...)
  const [ver, setVer] = useState(0);
  const bump = useCallback(() => setVer((v) => v + 1), []);

  const value = {
    ver, bump,
    t, lang, locale, setLang, themeKey, setThemeKey, dark, toggleDark,
    token, me, setMe, booting, signIn, logout, api, socket,
    toast, toastMsg, errText,
    users, follows, blocks, rel, requests, notifs, setNotifs, refreshSocial, storyAud, setStoryAud,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ---------- small helpers ---------- */
export const initials = (name) => (name || '?').trim().charAt(0).toUpperCase();
export const isVideoUrl = (u) => /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(u || '');

export function useFmt() {
  const { locale, t } = useApp();
  return useMemo(() => ({
    time: (d) => new Date(d).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }),
    dateTime: (d) => new Date(d).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
    day: (d) => {
      const x = new Date(d), today = new Date(), y = new Date();
      y.setDate(today.getDate() - 1);
      if (x.toDateString() === today.toDateString()) return t('today');
      if (x.toDateString() === y.toDateString()) return t('yesterday');
      return x.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
    },
  }), [locale, t]);
}

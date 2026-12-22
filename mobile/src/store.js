import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getLocales } from 'expo-localization';
import { io } from 'socket.io-client';
import { createApi } from './shared/api.js';
import { makeT, detectLang, isLang, localeOf } from './shared/i18n/index.js';
import { API_URL } from './config.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export const THEMES = {
  neon: { n: 'Neon', a: '#ff5f7e', b: '#6f5bff' },
  mint: { n: 'Mint', a: '#19d3a2', b: '#1e9bff' },
  amber: { n: 'Amber', a: '#ffb02e', b: '#ff4f3c' },
  sky: { n: 'Sky', a: '#38c9ff', b: '#6a5cff' },
  rose: { n: 'Rose', a: '#ff4d8d', b: '#ff9a5c' },
};

export const palette = (dark, themeKey) => {
  const th = THEMES[themeKey] || THEMES.neon;
  return dark
    ? { dark, c1: th.a, c2: th.b, bg: '#0c0720', card: '#170f33', input: '#1d1440', line: 'rgba(160,140,255,0.18)', text: '#f1ecff', muted: '#a99fd0', chip: 'rgba(150,130,255,0.14)' }
    : { dark, c1: th.a, c2: th.b, bg: '#f4f1ff', card: '#ffffff', input: '#ffffff', line: '#e4dcff', text: '#1b1233', muted: '#7b72a0', chip: '#ece6ff' };
};

const kv = {
  get: (k) => AsyncStorage.getItem(k).catch(() => null),
  set: (k, v) => AsyncStorage.setItem(k, v).catch(() => {}),
};

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState('mr');
  const [themeKey, setThemeKeyState] = useState('neon');
  const [dark, setDark] = useState(Appearance.getColorScheme() === 'dark');
  const [token, setToken] = useState(null);
  const tokenRef = useRef(null);
  const [me, setMe] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const t = useMemo(() => makeT(lang), [lang]);
  const locale = localeOf(lang);
  const colors = useMemo(() => palette(dark, themeKey), [dark, themeKey]);

  /* ---------- boot: read saved settings + token ---------- */
  useEffect(() => {
    (async () => {
      const [l, th, d, tk] = await Promise.all([kv.get('yaaro_lang'), kv.get('yaaro_theme'), kv.get('yaaro_dark'), SecureStore.getItemAsync('yaaro_token').catch(() => null)]);
      let code = l;
      if (!isLang(code)) { try { code = detectLang(getLocales().map((x) => x.languageCode)); } catch { code = 'mr'; } }
      setLangState(code);
      if (THEMES[th]) setThemeKeyState(th);
      if (d !== null) setDark(d === '1');
      if (tk) { tokenRef.current = tk; setToken(tk); }
      setReady(true);
    })();
  }, []);

  const logout = useCallback(async () => {
    await SecureStore.deleteItemAsync('yaaro_token').catch(() => {});
    tokenRef.current = null; setToken(null); setMe(null);
  }, []);
  const api = useMemo(() => createApi({ baseUrl: API_URL, getToken: () => tokenRef.current, onUnauthorized: logout }), [logout]);

  const signIn = useCallback(async (tk, user) => {
    await SecureStore.setItemAsync('yaaro_token', tk).catch(() => {});
    tokenRef.current = tk; setToken(tk); setMe(user);
    if (user.lang && isLang(user.lang)) { setLangState(user.lang); kv.set('yaaro_lang', user.lang); }
  }, []);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    api.me().then((r) => { if (alive) { setMe(r.user); if (isLang(r.user.lang)) setLangState(r.user.lang); } }).catch(() => {});
    return () => { alive = false; };
  }, [token, api]);

  const setLang = useCallback((code) => {
    if (!isLang(code)) return;
    setLangState(code); kv.set('yaaro_lang', code);
    if (tokenRef.current) api.updateMe({ lang: code }).catch(() => {});
  }, [api]);
  const setThemeKey = (k) => { setThemeKeyState(k); kv.set('yaaro_theme', k); };
  const toggleDark = () => setDark((d) => { kv.set('yaaro_dark', d ? '0' : '1'); return !d; });

  const toastTimer = useRef(null);
  const toast = useCallback((m) => { setToastMsg(m); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToastMsg(null), 2400); }, []);
  const errText = useCallback((e) => { const k = 'e_' + (e && e.code); const s = t(k); return s === k ? t('failed') : s; }, [t]);

  /* ---------- socket ---------- */
  const [socket, setSocket] = useState(null);
  useEffect(() => {
    if (!token || !me) return undefined;
    const s = io(API_URL, { auth: { token }, transports: ['websocket'] });
    setSocket(s);
    return () => { s.close(); setSocket(null); };
  }, [token, me && me.id]); // eslint-disable-line

  /* ---------- social data ---------- */
  const [users, setUsers] = useState({});
  const [follows, setFollows] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [rel, setRel] = useState({ close: [], muted: [], restricted: [] });
  const [requests, setRequests] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [storyAud, setStoryAudState] = useState('all');
  const setStoryAud = (v) => { setStoryAudState(v); kv.set('yaaro_aud', v); };
  useEffect(() => { kv.get('yaaro_aud').then((v) => v && setStoryAudState(v)); }, []);
  const [ver, setVer] = useState(0);
  const bump = useCallback(() => setVer((v) => v + 1), []);

  const refreshSocial = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const [u, f, b, r, rq, n] = await Promise.all([api.users(), api.follows(), api.blocks(), api.relations(), api.followRequests(), api.notifications()]);
      setUsers(Object.fromEntries(u.users.map((x) => [x.id, x])));
      setFollows(f.follows); setBlocks(b.users); setRel(r); setRequests(rq.requests); setNotifs(n.notifications);
    } catch { /* offline */ }
  }, [api]);
  useEffect(() => { if (me) refreshSocial(); }, [me && me.id, refreshSocial]); // eslint-disable-line

  useEffect(() => {
    if (!socket) return undefined;
    const onNotif = (n) => { setNotifs((l) => [{ ...n, read: false }, ...l]); if (['request', 'follow', 'accepted'].includes(n.type)) refreshSocial(); };
    socket.on('notif:new', onNotif);
    socket.on('social:update', refreshSocial);
    return () => { socket.off('notif:new', onNotif); socket.off('social:update', refreshSocial); };
  }, [socket, refreshSocial]);

  const value = {
    ready, t, lang, locale, setLang, themeKey, setThemeKey, dark, toggleDark, colors,
    token, me, setMe, signIn, logout, api, socket, toast, toastMsg, errText,
    users, follows, blocks, rel, requests, notifs, setNotifs, refreshSocial, storyAud, setStoryAud, ver, bump,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const initials = (n) => (n || '?').trim().charAt(0).toUpperCase();

export function useFmt() {
  const { locale, t } = useApp();
  return useMemo(() => ({
    time: (d) => new Date(d).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }),
    dateTime: (d) => new Date(d).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
    day: (d) => {
      const x = new Date(d), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
      if (x.toDateString() === today.toDateString()) return t('today');
      if (x.toDateString() === y.toDateString()) return t('yesterday');
      return x.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
    },
  }), [locale, t]);
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp, useFmt } from '../store.jsx';
import { useNav } from '../nav.jsx';
import { Avatar, Empty, TopBar } from '../components/ui.jsx';
import { PostGrid } from './Profile.jsx';

/** Opens a post/reel from a grid in the media viewer */
function useOpenMedia() {
  const nav = useNav();
  const { api } = useApp();
  return (p) => nav.openViewer({
    items: [{ url: p.url, kind: p.kind, title: (p.name ? '@' + (p.username || p.name) + ' ' : '') + (p.caption || ''), onShow: () => api.addHistory({ type: 'watch', refId: p.id }).catch(() => {}) }],
  });
}

/** Saved / History / Blocked / Requests / Activity / Close friends / Muted & restricted */
export function Hub({ mode: spec }) {
  const mode = typeof spec === 'object' ? spec.mode : spec; // followers / following come as { mode, id }
  const listId = typeof spec === 'object' ? spec.id : null;
  const { t, api, users, me, blocks, rel, requests, notifs, setNotifs, refreshSocial, toast, errText } = useApp();
  const fmt = useFmt();
  const nav = useNav();
  const openMedia = useOpenMedia();
  const [saved, setSaved] = useState(null);
  const [history, setHistory] = useState(null);
  const [list, setList] = useState(null);

  const loadSaved = useCallback(() => api.saved().then((r) => setSaved(r.posts)).catch(() => setSaved([])), [api]);
  const loadHistory = useCallback(() => api.history().then((r) => setHistory(r.history)).catch(() => setHistory([])), [api]);

  useEffect(() => {
    if (mode === 'saved') loadSaved();
    if (mode === 'history') loadHistory();
    if (mode === 'activity') {
      refreshSocial();
      api.readNotifications().then(() => setNotifs((l) => l.map((n) => ({ ...n, read: true })))).catch(() => {});
    }
    if (mode === 'followers' || mode === 'following') api[mode](listId).then((r) => setList(r.users)).catch(() => setList([]));
    if (mode === 'requests' || mode === 'close' || mode === 'limits') refreshSocial();
  }, [mode, listId]); // eslint-disable-line react-hooks/exhaustive-deps

  const titles = { followers: 'statFollowers', following: 'statFollowing', saved: 'hubSaved', history: 'hubHistory', blocked: 'hubBlocked', requests: 'hubRequests', activity: 'hubActivity', close: 'hubClose', limits: 'hubLimits' };
  const fail = (e) => toast(errText(e));
  const row = (key, avatarUser, main, sub, onClick, buttons) => (
    <div className="row2" key={key}>
      {avatarUser && <Avatar user={avatarUser} size={38} />}
      <div className="rowMain" onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}><b>{main}</b><small>{sub}</small></div>
      {buttons.map(([label, fn], i) => <button key={i} className="miniBtn" onClick={fn}>{label}</button>)}
    </div>
  );
  const people = Object.values(users).filter((u) => u.id !== me.id);

  let body = null;
  if (mode === 'saved') {
    body = saved === null ? <Empty>{t('loading')}</Empty> : !saved.length
      ? <Empty>{t('nothingSaved')}<br />{t('savedHint')}</Empty>
      : <PostGrid posts={saved} onOpen={(i) => openMedia(saved[i])} />;
  } else if (mode === 'history') {
    body = history === null ? <Empty>{t('loading')}</Empty> : !history.length ? <Empty>{t('noHistory')}</Empty> : history.map((h) => {
      let main, go;
      if (h.type === 'search') { main = '🔍 ' + h.text; go = () => { nav.closeHub(); nav.goTab('chats'); }; }
      else if (h.type === 'profile') { main = '👤 ' + (h.name || t('unknown')); go = () => users[h.refId] && nav.openProfile(h.refId); }
      else { main = '🎬 ' + (h.caption || (h.reel ? t('navReels') : t('msgVideo'))); go = h.url ? () => openMedia({ id: h.refId, url: h.url, kind: h.mediaKind || 'video', caption: h.caption }) : null; }
      return row(h.id, null, main, fmt.dateTime(h.createdAt), go, [['✕', () => api.deleteHistory(h.id).then(loadHistory).catch(fail)]]);
    });
  } else if (mode === 'followers' || mode === 'following') {
    body = list === null ? <Empty>{t('loading')}</Empty> : !list.length ? <Empty>{t('search_noResults')}</Empty> : list.map((u) => row(u.id, u, u.name, '@' + u.username, () => nav.openProfile(u.id), []));
  } else if (mode === 'blocked') {
    body = !blocks.length ? <Empty>{t('noBlocked')}</Empty> : blocks.map((u) => row(u.id, u, u.name, '@' + u.username, null, [[t('unblock'), () => api.unblock(u.id).then(refreshSocial).catch(fail)]]));
  } else if (mode === 'requests') {
    body = !requests.length ? <Empty>{t('noRequests')}</Empty> : requests.map((u) => row(u.id, u, u.name, '@' + u.username, () => nav.openProfile(u.id), [
      [t('accept'), () => api.acceptRequest(u.id).then(refreshSocial).catch(fail)],
      [t('decline'), () => api.declineRequest(u.id).then(refreshSocial).catch(fail)],
    ]));
  } else if (mode === 'activity') {
    const text = (n) => {
      const map = { follow: 'nFollow', request: 'nRequest', accepted: 'nAccepted', like: 'nLike', comment: 'nComment', reply: 'nReply', clike: 'nClike', mention: 'nMention' };
      return t(map[n.type] || 'nOther', { name: n.fromName || t('someone'), text: n.text || '' });
    };
    body = !notifs.length ? <Empty>{t('noActivity')}</Empty> : notifs.map((n) => row(n.id, { name: n.fromName, photo: n.photo }, text(n), fmt.dateTime(n.createdAt), () => n.from && users[n.from] && nav.openProfile(n.from), []));
  } else if (mode === 'close' || mode === 'limits') {
    const kinds = mode === 'close'
      ? [['close', 'add', 'remove']]
      : [['muted', 'mute', 'unmute'], ['restricted', 'restrict', 'unrestrict']];
    body = (
      <>
        <div className="hint">{t(mode === 'close' ? 'closeHint' : 'limitsHint')}</div>
        {people.map((u) => row(u.id, u, u.name, '@' + u.username, null, kinds.map(([k, on, off]) => {
          const has = rel[k].includes(u.id);
          return [t(has ? off : on), () => api.toggleRelation(k, u.id).then(refreshSocial).catch(fail)];
        })))}
      </>
    );
  }

  const clear = mode === 'history' && history && history.length
    ? <button className="miniBtn" onClick={() => confirm(t('clearHistoryConfirm')) && api.clearHistory().then(loadHistory).catch(fail)}>{t('clearAll')}</button>
    : null;

  return (
    <div className="overlay hub">
      <TopBar title={t(titles[mode] || 'appName')} onBack={nav.closeHub} right={clear} />
      <div className="scroll">{body}</div>
    </div>
  );
}

/** #hashtag results */
export function TagResults({ tag }) {
  const { t, api, toast, errText } = useApp();
  const nav = useNav();
  const openMedia = useOpenMedia();
  const [posts, setPosts] = useState(null);
  useEffect(() => { api.tag(tag).then((r) => setPosts(r.posts)).catch((e) => { toast(errText(e)); setPosts([]); }); }, [api, tag]); // eslint-disable-line
  return (
    <div className="overlay hub">
      <TopBar title={posts ? t('tagResults', { tag, n: posts.length }) : '#' + tag} onBack={nav.closeTag} />
      <div className="scroll">
        {posts === null ? <Empty>{t('loading')}</Empty> : !posts.length ? <Empty>{t('search_noResults')}</Empty> : <PostGrid posts={posts} onOpen={(i) => openMedia(posts[i])} />}
      </div>
    </div>
  );
}

/** Photos / videos shared in one chat */
export function Gallery({ items }) {
  const { t, api } = useApp();
  const nav = useNav();
  const [f, setF] = useState('all');
  const list = useMemo(() => items.filter((x) => f === 'all' || x.kind === f).slice().reverse(), [items, f]);
  return (
    <div className="overlay hub">
      <TopBar title={t('gallery')} onBack={nav.closeGallery} />
      <div className="tabsRow">
        {[['all', 'galAll'], ['image', 'galPhotos'], ['video', 'galVideos']].map(([k, key]) => (
          <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{t(key)}</button>
        ))}
      </div>
      <div className="scroll">
        {!list.length ? <Empty>{t('galEmpty')}</Empty> : (
          <div className="pGrid">
            {list.map((x, i) => (
              <div className="gc" key={i} onClick={() => nav.openViewer({ items: [{ url: x.url, kind: x.kind, title: x.name || '' }] })}>
                {x.kind === 'video' ? <video src={api.abs(x.url)} muted preload="metadata" playsInline /> : <img src={api.abs(x.url)} loading="lazy" alt="" />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

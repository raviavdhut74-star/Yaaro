import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../store.jsx';
import { useNav } from '../nav.jsx';
import Icon from '../components/Icon.jsx';
import PostCard from '../components/PostCard.jsx';
import { Avatar, Empty, useFilePicker } from '../components/ui.jsx';
import { useUpload } from '../components/hooks.jsx';

function StoryBar() {
  const { t, api, me, rel, storyAud, toast, errText, ver, bump } = useApp();
  const nav = useNav();
  const upload = useUpload();
  const [stories, setStories] = useState([]);

  const load = useCallback(() => api.stories().then((r) => setStories(r.stories)).catch(() => {}), [api]);
  useEffect(() => { load(); const iv = setInterval(load, 30000); return () => clearInterval(iv); }, [load, ver]);

  const groups = useMemo(() => {
    const g = {};
    stories.forEach((s) => { (g[s.uid] = g[s.uid] || []).push(s); });
    return Object.values(g).sort((a, b) => (b[0].uid === me.id) - (a[0].uid === me.id));
  }, [stories, me.id]);

  const pick = useFilePicker('image/*,video/*', async (f) => {
    const isV = f.type.startsWith('video/');
    if (!isV && !f.type.startsWith('image/')) return toast(t('choosePhotoVideo'));
    if (storyAud === 'close' && !rel.close.length) return toast(t('e_no_close_friends'));
    toast(t('uploading'));
    const up = await upload(f);
    if (!up) return;
    try { await api.addStory({ url: up.url, kind: isV ? 'video' : 'image', closeOnly: storyAud === 'close' }); toast(t('storyAdded')); load(); }
    catch (e) { toast(errText(e)); }
  });

  const play = (arr) => {
    const start = Math.max(0, arr.findIndex((s) => !s.seen));
    nav.openViewer({
      index: start,
      items: arr.map((s) => ({
        url: s.url, kind: s.kind,
        title: t('storyOfName', { name: s.uid === me.id ? t('you') : s.name }) + (s.close ? ' 💚' : '') + ' · ' + new Date(s.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        onShow: () => { if (!s.seen) { s.seen = true; api.seeStory(s.id).catch(() => {}); } },
        onDelete: s.uid === me.id ? () => api.deleteStory(s.id).then(() => { load(); bump(); }).catch(() => {}) : null,
      })),
    });
  };

  return (
    <div className="storyBar">
      <div className="sItem" onClick={() => pick()}>
        <div className="sCircle add"><Icon name="plus" /></div>
        <span>{t('yourStory')}</span>
      </div>
      {groups.map((arr) => {
        const f = arr[arr.length - 1];
        const seen = arr.every((s) => s.seen);
        return (
          <div className="sItem" key={f.uid} onClick={() => play(arr)}>
            <div className={'sCircle sRing' + (seen ? ' seen' : '')}>
              <Avatar user={{ name: f.name, photo: f.kind === 'image' ? f.url : f.photo }} size={44} />
            </div>
            <span>{arr.some((s) => s.close) ? '💚 ' : ''}{f.uid === me.id ? t('you') : f.name}</span>
          </div>
        );
      })}
    </div>
  );
}

function Trending() {
  const { t, api, ver } = useApp();
  const nav = useNav();
  const [tags, setTags] = useState([]);
  useEffect(() => { api.trending().then((r) => setTags(r.tags)).catch(() => {}); }, [api, ver]);
  if (!tags.length) return null;
  return (
    <div className="trendBar">
      <span className="trendLbl">🔥 {t('trending')}</span>
      {tags.map((x) => <button key={x.tag} className="trendChip" onClick={() => nav.openTag(x.tag)}>#{x.tag}</button>)}
    </div>
  );
}

export default function Home() {
  const { t, api, ver, notifs } = useApp();
  const nav = useNav();
  const [posts, setPosts] = useState(null);
  const [older, setOlder] = useState([]);     // pages loaded with "Load more"
  const [next, setNext] = useState(null);     // cursor of the next older page
  const [loadingMore, setLoadingMore] = useState(false);

  const hasOlder = React.useRef(false);
  // the 25 s refresh only replaces the newest page; older pages loaded with "Load more" stay where they are
  const load = useCallback(() => api.feed().then((r) => { setPosts(r.posts); if (!hasOlder.current) setNext(r.next); }).catch(() => setPosts((p) => p || [])), [api]);
  const loadMore = async () => {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    try { const r = await api.feed(next); hasOlder.current = true; setOlder((o) => [...o, ...r.posts]); setNext(r.next); }
    catch { /* keep the button, user can try again */ }
    setLoadingMore(false);
  };
  const all = useMemo(() => {
    const seen = new Set((posts || []).map((p) => p.id));
    return posts ? [...posts, ...older.filter((p) => !seen.has(p.id))] : null;
  }, [posts, older]);
  useEffect(() => { load(); }, [load, ver]);
  useEffect(() => {
    const iv = setInterval(() => !document.hidden && load(), 25000);
    return () => clearInterval(iv);
  }, [load]);

  const unread = notifs.some((n) => !n.read);
  return (
    <div className="screen" id="home">
      <div className="header igHead">
        <div className="logoT brand"><img src="/logo.svg" alt="" />{t('appName')}</div>
        <div className="hactions">
          <button className={'ib' + (unread ? ' dot' : '')} onClick={() => nav.openHub('activity')} aria-label="activity"><Icon name="bell" /></button>
          <button className="ib" onClick={() => nav.goTab('chats')} aria-label="chats"><Icon name="send" /></button>
        </div>
      </div>
      <div className="scroll">
        <StoryBar />
        <Trending />
        {posts === null && <Empty>{t('loading')}</Empty>}
        {posts && !posts.length && <Empty>{t('noPosts')}<br />{t('noPostsHint')}</Empty>}
        {all && all.map((p) => <PostCard key={p.id} post={p} onDeleted={(id) => { setPosts((l) => l.filter((x) => x.id !== id)); setOlder((l) => l.filter((x) => x.id !== id)); }} />)}
        {all && next && <button className="nBtn" style={{ margin: '12px auto', display: 'block' }} onClick={loadMore} disabled={loadingMore}>{loadingMore ? t('loading') : t('loadMore')}</button>}
      </div>
    </div>
  );
}

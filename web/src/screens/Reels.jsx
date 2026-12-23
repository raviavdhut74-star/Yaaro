import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../store.jsx';
import { useNav } from '../nav.jsx';
import Icon from '../components/Icon.jsx';
import { Empty, Tagged, useFilePicker } from '../components/ui.jsx';
import { useReport, useUpload } from '../components/hooks.jsx';

function Reel({ reel: initial, muted, onToggleMute, onDeleted, registerRef }) {
  const { t, api, me, toast, errText, bump } = useApp();
  const nav = useNav();
  const [r, setR] = useState(initial);
  const [report, reportNode] = useReport();
  useEffect(() => { setR(initial); }, [initial]); // refresh नंतर नवीन likes/comments
  const vref = useRef(null);

  const like = async () => {
    const prev = r;
    setR((x) => ({ ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) }));
    try { const res = await api.likePost(r.id); setR((x) => ({ ...x, liked: res.liked, likes: res.likes })); } catch (e) { setR(prev); toast(errText(e)); }
  };
  const save = () => api.savePost(r.id).then((res) => { setR((x) => ({ ...x, saved: res.saved })); toast(res.saved ? t('savedToast') : t('removedSaved')); }).catch((e) => toast(errText(e)));
  const del = async () => { if (confirm(t('deleteReel'))) { try { await api.deletePost(r.id); onDeleted(r.id); bump(); } catch (e) { toast(errText(e)); } } };

  return (
    <section className="reel" data-id={r.id} ref={(el) => registerRef(el, vref, r)}>
      <video ref={vref} src={api.abs(r.url)} loop muted={muted} playsInline preload="metadata"
        onClick={(e) => (e.target.paused ? e.target.play().catch(() => {}) : e.target.pause())} onDoubleClick={like} />
      <div className="reelInfo">
        <b onClick={() => nav.openProfile(r.uid)}>@{r.username || r.name}</b>
        <div><Tagged text={r.caption} onTag={nav.openTag} /></div>
      </div>
      <div className="reelSide">
        <button onClick={like}><Icon name="heart" fill={r.liked} /><small>{r.likes}</small></button>
        <button onClick={() => nav.openComments(r)}><Icon name="comment" /><small>{r.comments}</small></button>
        <button onClick={() => nav.openForward({ type: 'video', url: r.url, text: r.caption || '' })}><Icon name="send" /></button>
        <a className="btnlike" href={api.abs(r.url)} download target="_blank" rel="noopener noreferrer"><Icon name="download" /></a>
        <button onClick={save}><Icon name="bookmark" fill={r.saved} /></button>
        {r.uid !== me.id && <button onClick={() => report('reel', r.id, r.uid)}><Icon name="flag" /></button>}
        <button onClick={onToggleMute}><Icon name={muted ? 'mute' : 'volume'} /></button>
        {r.uid === me.id && <button onClick={del}><Icon name="trash" /></button>}
      </div>
      {reportNode}
    </section>
  );
}

export default function Reels() {
  const { t, api, toast, errText, ver, bump } = useApp();
  const nav = useNav();
  const upload = useUpload();
  const [reels, setReels] = useState(null);
  const [muted, setMuted] = useState(false);
  const feed = useRef(null);
  const obs = useRef(null);

  const load = useCallback(() => api.reels().then((r) => setReels(r.posts)).catch(() => setReels((x) => x || [])), [api]);
  useEffect(() => { load(); }, [load, ver]);

  // play the reel that is mostly in view, pause the others
  useEffect(() => {
    obs.current = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target.querySelector('video');
      if (!v) return;
      if (e.isIntersecting && e.intersectionRatio > 0.6) {
        if (e.target.dataset.id) api.addHistory({ type: 'watch', refId: e.target.dataset.id }).catch(() => {});
        v.play().catch(() => { setMuted(true); v.muted = true; v.play().catch(() => {}); });
      } else v.pause();
    }), { root: feed.current, threshold: [0, 0.6, 1] });
    if (feed.current) feed.current.querySelectorAll('.reel').forEach((el) => obs.current.observe(el));
    return () => obs.current && obs.current.disconnect();
  }, [api, reels]);
  const registerRef = () => {}; // reels are observed in the effect above once they are in the DOM

  const pick = useFilePicker('video/*', async (f) => {
    if (!f.type.startsWith('video/')) return toast(t('chooseVideo'));
    const cap = prompt(t('captionPrompt')) || '';
    toast(t('uploading'));
    const up = await upload(f);
    if (!up) return;
    try { await api.createPost({ url: up.url, kind: 'video', caption: cap, reel: true }); toast(t('reelAdded')); bump(); }
    catch (e) { toast(errText(e)); }
  });

  return (
    <div className="overlay reels">
      <div className="reelTop">
        <button className="rb" onClick={nav.closeReels}><Icon name="back" /></button>
        <span>{t('navReels')}</span>
        <button className="rb" onClick={() => pick()}><Icon name="plus" /></button>
      </div>
      <div className="reelFeed" ref={feed}>
        {reels === null && <Empty>{t('loading')}</Empty>}
        {reels && !reels.length && <Empty>{t('noReels')}<br />{t('noReelsHint')}</Empty>}
        {reels && reels.map((r) => (
          <Reel key={r.id} reel={r} muted={muted} onToggleMute={() => setMuted((m) => !m)} onDeleted={(id) => setReels((l) => l.filter((x) => x.id !== id))} registerRef={registerRef} />
        ))}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { useApp } from '../store.jsx';
import { useNav } from '../nav.jsx';
import Icon from './Icon.jsx';
import { Avatar, Tagged } from './ui.jsx';
import { useReport, useOpenMention } from './hooks.jsx';

/** One post (photo or video) in the feed / search results. */
export default function PostCard({ post: initial, onDeleted }) {
  const { t, api, me, toast, errText, bump } = useApp();
  const nav = useNav();
  const [p, setP] = useState(initial);
  const [report, reportNode] = useReport();
  useEffect(() => { setP(initial); }, [initial]); // refresh नंतर नवीन likes/comments
  const openMention = useOpenMention();
  const [edit, setEdit] = useState(null); // null = not editing, string = caption being edited
  const mine = p.uid === me.id;

  const like = async () => {
    const prev = p;
    setP((x) => ({ ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) })); // optimistic
    try { const r = await api.likePost(p.id); setP((x) => ({ ...x, liked: r.liked, likes: r.likes })); }
    catch (e) { setP(prev); toast(errText(e)); }
  };
  const save = async () => {
    try { const r = await api.savePost(p.id); setP((x) => ({ ...x, saved: r.saved })); toast(r.saved ? t('savedToast') : t('removedSaved')); }
    catch (e) { toast(errText(e)); }
  };
  const del = async () => {
    if (!confirm(p.reel ? t('deleteReel') : t('deletePost'))) return;
    try { await api.deletePost(p.id); onDeleted && onDeleted(p.id); bump(); } catch (e) { toast(errText(e)); }
  };
  const saveCaption = async () => {
    try { const r = await api.editPost(p.id, edit.trim()); setP((x) => ({ ...x, caption: r.post.caption })); setEdit(null); toast(t('captionSaved')); bump(); }
    catch (e) { toast(errText(e)); }
  };
  const pin = async () => {
    try { const r = await api.pinPost(p.id); setP((x) => ({ ...x, pinned: r.pinned })); toast(r.pinned ? t('pinnedToast') : t('unpinnedToast')); bump(); }
    catch (e) { toast(errText(e)); }
  };
  const share = () => nav.openForward({ type: p.kind, url: p.url, text: p.caption || '' });
  const watch = () => api.addHistory({ type: 'watch', refId: p.id }).catch(() => {});

  return (
    <article className="post">
      <div className="pHead" onClick={() => nav.openProfile(p.uid)}>
        <Avatar user={{ name: p.name, photo: p.photo }} size={34} />
        <b>{p.name}</b>
      </div>
      {p.kind === 'video'
        ? <video className="pMedia" src={api.abs(p.url)} controls playsInline preload="metadata" onPlay={watch} />
        : <img className="pMedia" src={api.abs(p.url)} loading="lazy" alt="" onDoubleClick={like} />}
      <div className="pAct">
        <button className={p.liked ? 'liked' : ''} onClick={like}><Icon name="heart" fill={p.liked} /> {p.likes || ''}</button>
        <button onClick={() => nav.openComments(p)}><Icon name="comment" /> {p.comments || ''}</button>
        <button onClick={share}><Icon name="send" /></button>
        <a className="btnlike" href={api.abs(p.url)} download target="_blank" rel="noopener noreferrer"><Icon name="download" /></a>
        <button className={p.saved ? 'liked' : ''} onClick={save}><Icon name="bookmark" fill={p.saved} /></button>
        {!mine && <button onClick={() => report(p.reel ? 'reel' : 'post', p.id, p.uid)}><Icon name="flag" /></button>}
        {mine && <button onClick={() => setEdit(p.caption || '')} aria-label={t('editCaption')}><Icon name="edit" /></button>}
        {mine && <button className={p.pinned ? 'liked' : ''} onClick={pin} aria-label={p.pinned ? t('unpinPost') : t('pinPost')}><Icon name="pin" fill={p.pinned} /></button>}
        {mine && <button className="push" onClick={del}><Icon name="trash" /></button>}
      </div>
      {edit !== null && (
        <div className="capEdit">
          <input value={edit} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveCaption()} placeholder={t('captionPh')} maxLength={p.reel ? 150 : 200} autoFocus />
          <button className="nBtn" onClick={saveCaption}>{t('save')}</button>
          <button className="miniBtn" onClick={() => setEdit(null)}>{t('cancel')}</button>
        </div>
      )}
      {edit === null && p.caption && <div className="pCap"><b>{p.name} </b><Tagged text={p.caption} onTag={nav.openTag} onMention={openMention} /></div>}
      {reportNode}
    </article>
  );
}

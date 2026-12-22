import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../store.jsx';
import { Avatar, Sheet, Tagged } from './ui.jsx';
import { useNav } from '../nav.jsx';
import { useOpenMention } from './hooks.jsx';
import Icon from './Icon.jsx';

export default function Comments({ post, onClose }) {
  const { t, api, me, toast, errText, bump } = useApp();
  const [list, setList] = useState(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const nav = useNav();
  const openMention = useOpenMention();

  const load = useCallback(() => api.comments(post.id).then((r) => setList(r.comments)).catch((e) => { toast(errText(e)); setList([]); }), [api, post.id, toast, errText]);
  useEffect(() => { load(); }, [load]);

  async function send() {
    const v = text.trim();
    if (!v) return;
    setText('');
    try { await api.addComment(post.id, v, replyTo && replyTo.id); setReplyTo(null); await load(); bump(); }
    catch (e) { toast(errText(e)); setText(v); }
  }
  const like = (c) => api.likeComment(c.id).then(load).catch((e) => toast(errText(e)));
  const del = (c) => api.deleteComment(c.id).then(() => { load(); bump(); }).catch((e) => toast(errText(e)));

  const tops = (list || []).filter((c) => !c.parentId);
  const row = (c, isReply) => (
    <div className={'cm' + (isReply ? ' reply' : '')} key={c.id}>
      <Avatar user={{ name: c.name, photo: c.photo }} size={28} />
      <div className="cmBody">
        <div><b>{c.name}</b> <span><Tagged text={c.text} onTag={(x) => { onClose(); nav.openTag(x); }} onMention={(u) => { onClose(); openMention(u); }} /></span></div>
        <div className="cmAct">
          <button onClick={() => like(c)}>{c.liked ? '❤️' : '🤍'}{c.likes ? ' ' + c.likes : ''}</button>
          {!isReply && <button onClick={() => { setReplyTo({ id: c.id, name: c.name }); }}>{t('mReply')}</button>}
          {(c.uid === me.id || post.uid === me.id) && <button onClick={() => del(c)}>✕</button>}
        </div>
      </div>
    </div>
  );

  return (
    <Sheet title={t('comments')} onClose={onClose}>
      <div className="cmList">
        {list === null && <div className="empty">{t('loading')}</div>}
        {list && !tops.length && <div className="empty">{t('noComments')}</div>}
        {tops.map((c) => (
          <React.Fragment key={c.id}>
            {row(c, false)}
            {list.filter((k) => k.parentId === c.id).map((k) => row(k, true))}
          </React.Fragment>
        ))}
      </div>
      <div className="cmForm">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder={replyTo ? t('replyingToUser', { name: replyTo.name }) : t('writeComment')} maxLength={300} autoFocus />
        <button className="ib" onClick={send}><Icon name="send" /></button>
      </div>
    </Sheet>
  );
}

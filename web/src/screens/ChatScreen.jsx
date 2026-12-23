import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useFmt } from '../store.jsx';
import { useNav } from '../nav.jsx';
import Icon from '../components/Icon.jsx';
import { ActionSheet, Avatar, useFilePicker } from '../components/ui.jsx';
import { useUpload } from '../components/hooks.jsx';
import { useCall } from '../components/CallLayer.jsx';

const preview = (t, m) => {
  const map = { image: 'msgPhoto', video: 'msgVideo', audio: 'msgAudio', file: 'msgFile', snap: 'msgSnap' };
  return map[m.type] ? t(map[m.type]) : m.text;
};

export default function ChatScreen({ peer }) {
  const { t, api, me, socket, toast, errText } = useApp();
  const nav = useNav();
  const fmt = useFmt();
  const { startCall } = useCall();
  const upload = useUpload();

  const [msgs, setMsgs] = useState(null);
  const [peerRead, setPeerRead] = useState(null);
  const [pres, setPres] = useState({ online: false, lastSeen: null });
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [menu, setMenu] = useState(null);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const typingOff = useRef(null);
  const typingSent = useRef(false);
  const typingTimer = useRef(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const lp = useRef(null);

  const chatId = useMemo(() => [me.id, peer.id].sort().join('_'), [me.id, peer.id]);
  const names = { [me.id]: me.name, [peer.id]: peer.name };

  const upsert = useCallback((m) => setMsgs((l) => {
    if (!l) return [m];
    const i = l.findIndex((x) => x.id === m.id);
    if (i >= 0) { const c = l.slice(); c[i] = m; return c; }
    return [...l, m];
  }), []);

  /* load + realtime */
  useEffect(() => {
    let alive = true;
    api.messages(peer.id).then((r) => { if (!alive) return; setMsgs(r.messages); setPeerRead(r.peerLastRead); setPres(r.peer); api.markRead(peer.id).catch(() => {}); })
      .catch((e) => { toast(errText(e)); setMsgs([]); });
    return () => { alive = false; };
  }, [api, peer.id, toast, errText]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('presence:watch', { userId: peer.id }, (r) => r && !r.error && setPres(r));
    const onNew = ({ message }) => { if (message.chatId !== chatId) return; upsert(message); if (message.from !== me.id) api.markRead(peer.id).catch(() => {}); };
    const onUpd = ({ message }) => message && message.chatId === chatId && upsert(message);
    const onDel = ({ id, chatId: c }) => c === chatId && setMsgs((l) => l && l.filter((x) => x.id !== id));
    const onRead = ({ chatId: c, at }) => c === chatId && setPeerRead(at);
    const onTyping = ({ from, typing: ty }) => { if (from === peer.id) { setTyping(ty); clearTimeout(typingOff.current); if (ty) typingOff.current = setTimeout(() => setTyping(false), 6000); } };
    const onPres = (p) => p.userId === peer.id && setPres({ online: p.online, lastSeen: p.lastSeen });
    socket.on('message:new', onNew); socket.on('message:update', onUpd); socket.on('message:delete', onDel);
    socket.on('chat:read', onRead); socket.on('typing', onTyping); socket.on('presence', onPres);
    return () => {
      socket.emit('presence:unwatch', { userId: peer.id });
      socket.off('message:new', onNew); socket.off('message:update', onUpd); socket.off('message:delete', onDel);
      socket.off('chat:read', onRead); socket.off('typing', onTyping); socket.off('presence', onPres);
    };
  }, [socket, peer.id, chatId, upsert, api, me.id]);

  // socket पुन्हा जोडल्यावर: presence आणि चुकलेले मेसेज
  useEffect(() => {
    if (!socket) return undefined;
    const again = () => {
      socket.emit('presence:watch', { userId: peer.id }, (r) => r && !r.error && setPres(r));
      api.messages(peer.id).then((r) => { setMsgs(r.messages); setPeerRead(r.peerLastRead); api.markRead(peer.id).catch(() => {}); }).catch(() => {});
    };
    socket.on('connect', again);
    return () => socket.off('connect', again);
  }, [socket, api, peer.id]);

  // chat सोडल्यावर mic बंद, अर्धवट recording पाठवू नका
  useEffect(() => () => {
    const rec = recorder.current;
    if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); rec.stream.getTracks().forEach((x) => x.stop()); }
    clearTimeout(typingTimer.current);
    if (typingSent.current && socket) socket.emit('typing', { to: peer.id, typing: false });
  }, [socket, peer.id]);

  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs && msgs.length]);

  /* sending */
  const post = async (body) => {
    try {
      const r = await api.sendMessage(peer.id, { ...body, replyTo: replyTo ? { id: replyTo.id, name: replyTo.name, text: preview(t, replyTo) } : undefined });
      upsert(r.message); setReplyTo(null);
      return true;
    } catch (e) { toast(errText(e)); return false; }
  };

  const send = async () => {
    const v = text.trim();
    if (!v) return;
    if (editing) {
      setText(''); const id = editing.id; setEditing(null);
      try { const r = await api.editMessage(id, v); upsert(r.message); } catch (e) { toast(errText(e)); }
      return;
    }
    setText(''); stopTyping();
    if (!(await post({ type: 'text', text: v }))) setText(v);
  };

  function onType(v) {
    setText(v);
    if (!socket) return;
    if (!typingSent.current) { typingSent.current = true; socket.emit('typing', { to: peer.id, typing: true }); }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, 2000);
  }
  function stopTyping() { if (typingSent.current && socket) { typingSent.current = false; socket.emit('typing', { to: peer.id, typing: false }); } }

  const sendFile = async (f, forceType) => {
    setBusy(true);
    const up = await upload(f);
    if (up) await post({ type: forceType || (up.kind === 'file' ? 'file' : up.kind), url: up.url, fileName: up.fileName || f.name });
    setBusy(false);
  };
  const attach = useFilePicker('*/*', (f) => sendFile(f));
  const snapPick = useFilePicker('image/*', (f) => sendFile(f, 'snap'));

  /* voice message */
  async function toggleRec() {
    if (recording && recorder.current) { recorder.current.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        setRecording(false);
        const blob = new Blob(chunks.current, { type: mime });
        if (blob.size) sendFile(new File([blob], mime === 'audio/webm' ? 'voice.webm' : 'voice.m4a', { type: mime }), 'audio');
      };
      rec.start(); recorder.current = rec; setRecording(true);
    } catch { toast(t('micDenied')); }
  }

  /* per-message actions */
  const react = (m) => api.react(m.id, '❤️').then((r) => upsert(r.message)).catch((e) => toast(errText(e)));
  const openSnap = async (m) => {
    if (m.from === me.id || m.opened) return;
    try {
      const r = await api.openSnap(m.id);
      nav.openViewer({ items: [{ url: r.url, kind: 'image', title: '📸 ' + peer.name }], secs: r.seconds });
    } catch (e) { toast(errText(e)); }
  };
  const openMenu = (m) => {
    const mine = m.from === me.id;
    const items = [
      [t('mReply'), () => setReplyTo(m)],
      m.type !== 'snap' && [t('mCopy'), () => navigator.clipboard && navigator.clipboard.writeText(m.text || m.url || '').then(() => toast(t('copied')))],
      m.type !== 'snap' && [t('mForward'), () => nav.openForward({ type: m.type, text: m.text, url: m.url, fileName: m.fileName })],
      [m.pinned ? t('mUnpin') : t('mPin'), () => api.pinMessage(m.id, !m.pinned).then((r) => upsert(r.message)).catch((e) => toast(errText(e)))],
    ].filter(Boolean);
    if (mine && m.type === 'text') items.push([t('mEdit'), () => { setEditing(m); setText(m.text); }]);
    if (mine) items.push([t('mDelete'), () => confirm(t('confirmDelete')) && api.deleteMessage(m.id).then(() => setMsgs((l) => l.filter((x) => x.id !== m.id))).catch((e) => toast(errText(e)))]);
    setMenu(items);
  };
  const press = {
    onTouchStart: (m) => () => { clearTimeout(lp.current); lp.current = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(15); openMenu(m); }, 420); },
    onTouchEnd: () => clearTimeout(lp.current),
  };

  /* derived */
  const pinned = (msgs || []).find((m) => m.pinned);
  const streak = useMemo(() => {
    const days = {};
    (msgs || []).forEach((m) => { const d = new Date(m.createdAt).toDateString(); (days[d] = days[d] || new Set()).add(m.from); });
    const d = new Date(); let n = 0;
    const ok = (x) => days[x.toDateString()] && days[x.toDateString()].size >= 2;
    if (!ok(d)) d.setDate(d.getDate() - 1);
    while (ok(d)) { n += 1; d.setDate(d.getDate() - 1); }
    return n;
  }, [msgs]);
  const sub = typing ? t('typing') : pres.online ? t('online') : pres.lastSeen ? t('lastSeen', { time: fmt.dateTime(pres.lastSeen) }) : '';
  const needle = q.trim().toLowerCase();
  const media = (msgs || []).filter((m) => (m.type === 'image' || m.type === 'video') && m.url).map((m) => ({ url: m.url, kind: m.type, name: names[m.from], t: +new Date(m.createdAt) }));

  let lastDay = '';
  return (
    <div className="screen chatScreen">
      <div className="header">
        <button className="ib" onClick={nav.closeChat}><Icon name="back" /></button>
        <Avatar user={peer} onClick={() => nav.openProfile(peer.id)} />
        <div className="hinfo grow" onClick={() => nav.openProfile(peer.id)}>
          <div className="htitle">{peer.name} {streak > 0 && <span className="streak">🔥{streak}</span>}</div>
          <div className="sub">{sub}</div>
        </div>
        <div className="hactions">
          <button className="ib" onClick={() => setSearching((s) => !s)}><Icon name="search" /></button>
          <button className="ib" onClick={() => nav.openGallery(media)}><Icon name="image" /></button>
          <button className="ib" onClick={() => startCall(peer, false)}><Icon name="phone" /></button>
          <button className="ib" onClick={() => startCall(peer, true)}><Icon name="video" /></button>
          <button className="ib" onClick={() => setMenu([[t('menuDeleteMine').replace(/^\S+\s/, ''), () => confirm(t('confirmDelete')) && api.deleteMyMessages(peer.id).then(() => setMsgs((l) => l.filter((x) => x.from !== me.id))).catch((e) => toast(errText(e)))]])}><Icon name="more" /></button>
        </div>
      </div>
      {searching && (
        <div className="searchBar"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchMsgs')} /><button className="ib" onClick={() => { setSearching(false); setQ(''); }}><Icon name="close" /></button></div>
      )}
      {pinned && (
        <div className="pinBar"><span>{t('pinnedLabel')}</span><span className="grow ellip">{preview(t, pinned)}</span>
          <button className="ib" onClick={() => api.pinMessage(pinned.id, false).then((r) => upsert(r.message))}><Icon name="close" size={16} /></button></div>
      )}

      <div className="chat" ref={box}>
        {msgs === null && <div className="empty">{t('loading')}</div>}
        {msgs && !msgs.length && <div className="empty">{t('noMessages')}</div>}
        {msgs && msgs.map((m) => {
          const mine = m.from === me.id;
          const day = new Date(m.createdAt).toDateString();
          const chip = day !== lastDay ? <div className="dateChip"><span>{fmt.day(m.createdAt)}</span></div> : null;
          lastDay = day;
          const hay = ((m.text || '') + ' ' + (m.fileName || '')).toLowerCase();
          const dim = needle && !hay.includes(needle);
          const reacts = Object.values(m.reactions || {}).join('');
          const read = peerRead && new Date(peerRead) >= new Date(m.createdAt);
          return (
            <React.Fragment key={m.id}>
              {chip}
              <div className={'row' + (mine ? ' mine' : '') + (dim ? ' dim' : '')}>
                <div className={'message' + (mine ? ' my' : '')}
                  onContextMenu={(e) => { e.preventDefault(); openMenu(m); }}
                  onTouchStart={press.onTouchStart(m)} onTouchEnd={press.onTouchEnd} onTouchMove={press.onTouchEnd}
                  onDoubleClick={() => react(m)}>
                  {m.replyTo && <div className="quote">{m.replyTo.name}: {m.replyTo.text}</div>}
                  {m.type === 'image' && <img className="media" src={api.abs(m.url)} alt="" loading="lazy" onClick={() => nav.openViewer({ items: [{ url: m.url, kind: 'image', title: names[m.from] }] })} />}
                  {m.type === 'video' && <video className="media" src={api.abs(m.url)} controls preload="metadata" playsInline />}
                  {m.type === 'audio' && <audio src={api.abs(m.url)} controls preload="metadata" />}
                  {m.type === 'file' && <a href={api.abs(m.url)} target="_blank" rel="noopener noreferrer">📄 {m.fileName || 'File'}</a>}
                  {m.type === 'snap' && (
                    <div className={'snap' + (m.opened ? ' done' : '') + (mine ? ' mineSnap' : '')} onClick={() => openSnap(m)}>
                      {m.opened ? t('snapOpened') : mine ? t('snapSent') : t('snapTap')}
                    </div>
                  )}
                  {m.type === 'text' && <div className="txt">{m.text}</div>}
                  {(m.type === 'image' || m.type === 'video') && <a className="dl" href={api.abs(m.url)} download target="_blank" rel="noopener noreferrer">{t('saveFile')}</a>}
                  <div className="time">{m.edited ? t('edited') + ' · ' : ''}{fmt.time(m.createdAt)}{mine && <span className={'tick' + (read ? ' read' : '')}>{read ? ' ✓✓' : ' ✓'}</span>}</div>
                  {reacts && <div className="react">{reacts}</div>}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {(replyTo || editing) && (
        <div className="replyBar"><span className="grow ellip">{editing ? '✏️ ' + t('editPrompt') : t('replyingTo', { name: replyTo.name })}: {preview(t, editing || replyTo)}</span>
          <button className="ib" onClick={() => { setReplyTo(null); setEditing(null); setText(''); }}><Icon name="close" size={16} /></button></div>
      )}
      <div className="inputArea">
        <div className="pill">
          <input value={text} onChange={(e) => onType(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder={recording ? t('recording') : t('msgPh')} autoComplete="off" disabled={recording} />
          <button onClick={() => attach()} disabled={busy} aria-label="attach"><Icon name={busy ? 'more' : 'clip'} /></button>
          <button onClick={() => snapPick({ accept: 'image/*', capture: 'environment' })} aria-label="snap"><Icon name="camera" /></button>
        </div>
        <button className={'round' + (recording ? ' rec' : '')} onClick={toggleRec} aria-label="voice"><Icon name={recording ? 'stop' : 'mic'} /></button>
        <button className="round send" onClick={send} aria-label="send"><Icon name="send" /></button>
      </div>
      {menu && <ActionSheet items={menu} onClose={() => setMenu(null)} />}
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp, useFmt } from '../store.jsx';
import { useNav } from '../nav.jsx';
import { Avatar, Empty } from '../components/ui.jsx';

function lastText(t, last) {
  if (!last) return '';
  const pre = last.mine ? t('you') + ': ' : '';
  const map = { image: 'msgPhoto', video: 'msgVideo', audio: 'msgAudio', file: 'msgFile', snap: 'msgSnap' };
  return pre + (map[last.type] ? t(map[last.type]) : last.text);
}

export default function Chats() {
  const { t, api, me, users, socket, ver } = useApp();
  const nav = useNav();
  const fmt = useFmt();
  const [chats, setChats] = useState(null);
  const [calls, setCalls] = useState([]);
  const [term, setTerm] = useState('');

  const load = useCallback(() => {
    api.chats().then((r) => setChats(r.chats)).catch(() => setChats((c) => c || []));
    api.calls().then((r) => setCalls(r.calls)).catch(() => {});
  }, [api]);
  useEffect(() => { load(); }, [load, ver]);
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('message:new', load); socket.on('message:delete', load); socket.on('connect', load);
    return () => { socket.off('message:new', load); socket.off('message:delete', load); socket.off('connect', load); };
  }, [socket, load]);

  const q = term.trim().toLowerCase().replace(/^@/, '');
  const found = useMemo(() => {
    if (!q || q.startsWith('#')) return [];
    return Object.values(users).filter((u) => u.id !== me.id && (u.name.toLowerCase().includes(q) || u.username.includes(q)));
  }, [q, users, me.id]);

  const submit = (e) => {
    if (e.key !== 'Enter' || !term.trim()) return;
    if (term.trim().startsWith('#')) nav.openTag(term.trim().slice(1).toLowerCase());
    else api.addHistory({ type: 'search', text: term.trim() }).catch(() => {});
  };

  const callLabel = (c) => {
    const out = c.from === me.id;
    const peer = out ? c.toName : c.fromName;
    const status = c.status === 'missed' ? t('callMissed') : c.status === 'declined' ? t('callDeclined') : c.status === 'cancelled' ? t('callCancelled') : out ? t('callOut') : t('callIn');
    return [(c.video ? '🎥 ' : '📞 ') + peer, status + ' · ' + fmt.dateTime(c.createdAt), out ? c.to : c.from];
  };

  return (
    <div className="screen" id="chats">
      <div className="ctitle">{t('chatsTitle')}</div>
      <input className="uSearch" placeholder={t('searchUsers')} value={term} onChange={(e) => setTerm(e.target.value)} onKeyDown={submit} autoComplete="off" autoCapitalize="none" />
      <div className="scroll">
        {q && found.map((u) => (
          <div className="uRow" key={u.id} onClick={() => nav.openProfile(u.id)}>
            <Avatar user={u} /><div className="grow"><b>{u.name}</b><small>@{u.username}</small></div>
          </div>
        ))}
        {q && !found.length && !term.startsWith('#') && <Empty>{t('search_noResults')}</Empty>}
        {!q && chats === null && <Empty>{t('loading')}</Empty>}
        {!q && chats && !chats.length && <Empty>{t('noChats')}</Empty>}
        {!q && chats && chats.map((c) => (
          <div className="uRow" key={c.user.id} onClick={() => nav.openChat(c.user)}>
            <Avatar user={c.user} />
            <div className="grow">
              <b>{c.user.name}{c.online && <i className="onl" />}</b>
              <small>{lastText(t, c.last)}</small>
            </div>
            {c.unread > 0 && <span className="badge">{c.unread}</span>}
          </div>
        ))}
        {!q && <div className="ctitle">{t('callsTitle')}</div>}
        {!q && !calls.length && <Empty>{t('noCalls')}</Empty>}
        {!q && calls.slice(0, 15).map((c) => {
          const [main, sub, pid] = callLabel(c);
          return <div className="uRow" key={c.id} onClick={() => users[pid] && nav.openProfile(pid)}><div className="grow"><b>{main}</b><small>{sub}</small></div></div>;
        })}
      </div>
    </div>
  );
}

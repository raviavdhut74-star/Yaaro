import React, { useEffect, useState } from 'react';
import { useApp } from '../store.jsx';
import { Avatar, Sheet } from './ui.jsx';

/** Pick a chat and send a message payload ({type,url,text,fileName}) to it. */
export default function ForwardSheet({ payload, onClose }) {
  const { t, api, toast, errText } = useApp();
  const [chats, setChats] = useState(null);
  useEffect(() => { api.chats().then((r) => setChats(r.chats)).catch(() => setChats([])); }, [api]);
  const send = async (u) => {
    try { await api.sendMessage(u.id, payload); toast(t('sentToChat')); onClose(); }
    catch (e) { toast(errText(e)); }
  };
  return (
    <Sheet title={t('forwardTo')} onClose={onClose}>
      <div className="cmList">
        {chats === null && <div className="empty">{t('loading')}</div>}
        {chats && !chats.length && <div className="empty">{t('noChats')}</div>}
        {chats && chats.map((c) => (
          <div className="row2" key={c.user.id} onClick={() => send(c.user)}><Avatar user={c.user} size={36} /><div className="rowMain"><b>{c.user.name}</b></div></div>
        ))}
      </div>
    </Sheet>
  );
}

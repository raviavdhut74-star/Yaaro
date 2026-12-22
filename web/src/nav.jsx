import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useApp } from './store.jsx';

const NavCtx = createContext(null);
export const useNav = () => useContext(NavCtx);

export function NavProvider({ children }) {
  const { me, api } = useApp();
  const [tab, setTab] = useState('home');          // home | chats | prof
  const [profId, setProfId] = useState(null);      // null = my own profile
  const [chatPeer, setChatPeer] = useState(null);  // user object
  const [hub, setHub] = useState(null);            // saved | history | blocked | requests | activity | close | limits
  const [reels, setReels] = useState(false);
  const [tag, setTag] = useState(null);
  const [gallery, setGallery] = useState(null);    // [{url, kind, name, t}]
  const [comments, setComments] = useState(null);  // post
  const [viewer, setViewer] = useState(null);      // { items, index, secs }
  const [forward, setForward] = useState(null);    // message payload to forward
  const [editProfile, setEditProfile] = useState(false);

  const nav = useMemo(() => ({
    tab, profId, chatPeer, hub, reels, tag, gallery, comments, viewer, forward, editProfile,
    goTab: (x) => { setTab(x); if (x === 'prof') setProfId(null); },
    openProfile: (id) => {
      setHub(null); setReels(false); setTag(null); setViewer(null);
      setChatPeer(null); setProfId(id === (me && me.id) ? null : id); setTab('prof');
      if (id !== (me && me.id)) api.addHistory({ type: 'profile', refId: id }).catch(() => {});
    },
    openChat: (u) => { setHub(null); setReels(false); setTag(null); setViewer(null); setChatPeer(u); },
    closeChat: () => { setChatPeer(null); setGallery(null); },
    openHub: setHub, closeHub: () => setHub(null),
    openReels: () => setReels(true), closeReels: () => setReels(false),
    openTag: (t) => { setReels(false); setHub(null); setViewer(null); setTag(t); },
    closeTag: () => setTag(null),
    openGallery: setGallery, closeGallery: () => setGallery(null),
    openComments: setComments, closeComments: () => setComments(null),
    openViewer: setViewer, closeViewer: () => setViewer(null),
    openForward: setForward, closeForward: () => setForward(null),
    openEditProfile: () => setEditProfile(true), closeEditProfile: () => setEditProfile(false),
  }), [tab, profId, chatPeer, hub, reels, tag, gallery, comments, viewer, forward, editProfile, me, api]);

  return <NavCtx.Provider value={nav}>{children}</NavCtx.Provider>;
}

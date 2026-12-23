import React, { useEffect } from 'react';
import { AppProvider, useApp } from './store.jsx';
import { NavProvider, useNav } from './nav.jsx';
import { CallProvider } from './components/CallLayer.jsx';
import Comments from './components/Comments.jsx';
import ForwardSheet from './components/ForwardSheet.jsx';
import Viewer from './components/Viewer.jsx';
import Icon from './components/Icon.jsx';
import { Toast, useFilePicker } from './components/ui.jsx';
import { useUpload } from './components/hooks.jsx';
import Login from './screens/Login.jsx';
import Home from './screens/Home.jsx';
import Reels from './screens/Reels.jsx';
import Chats from './screens/Chats.jsx';
import ChatScreen from './screens/ChatScreen.jsx';
import Profile from './screens/Profile.jsx';
import { Hub, TagResults, Gallery } from './screens/Overlays.jsx';

function BottomNav() {
  const { t, api, toast, errText, bump, notifs } = useApp();
  const nav = useNav();
  const upload = useUpload();

  const pick = useFilePicker('image/*,video/*', async (f) => {
    const isV = f.type.startsWith('video/');
    if (!isV && !f.type.startsWith('image/')) return toast(t('choosePhotoVideo'));
    const cap = prompt(t('captionPrompt')) || '';
    toast(t('uploading'));
    const up = await upload(f);
    if (!up) return;
    try { await api.createPost({ url: up.url, kind: isV ? 'video' : 'image', caption: cap }); toast(t('postAdded')); bump(); nav.goTab('home'); }
    catch (e) { toast(errText(e)); }
  });

  const Item = ({ id, icon, label, onClick, on }) => (
    <button className={on ? 'on' : ''} onClick={onClick}><i><Icon name={icon} /></i>{label}</button>
  );
  return (
    <nav id="nav">
      <Item id="home" icon="home" label={t('navHome')} on={nav.tab === 'home'} onClick={() => nav.goTab('home')} />
      <Item id="reels" icon="reels" label={t('navReels')} onClick={nav.openReels} />
      <Item id="post" icon="plus" label={t('navPost')} onClick={() => pick()} />
      <Item id="chats" icon="chat" label={t('navChats')} on={nav.tab === 'chats'} onClick={() => nav.goTab('chats')} />
      <Item id="prof" icon="user" label={t('navProfile')} on={nav.tab === 'prof'} onClick={() => nav.goTab('prof')} />
    </nav>
  );
}

function Main() {
  const nav = useNav();
  return (
    <>
      <div className="app">
        {nav.chatPeer ? <ChatScreen key={nav.chatPeer.id} peer={nav.chatPeer} /> : (
          <>
            {nav.tab === 'home' && <Home />}
            {nav.tab === 'chats' && <Chats />}
            {nav.tab === 'prof' && <Profile key={nav.profId || 'me'} />}
            <BottomNav />
          </>
        )}
      </div>
      {nav.reels && <Reels />}
      {nav.hub && <Hub mode={nav.hub} />}
      {nav.tag && <TagResults tag={nav.tag} />}
      {nav.gallery && <Gallery items={nav.gallery} />}
      {nav.comments && <Comments post={nav.comments} onClose={nav.closeComments} />}
      {nav.forward && <ForwardSheet payload={nav.forward} onClose={nav.closeForward} />}
      {nav.viewer && <Viewer items={nav.viewer.items} index={nav.viewer.index || 0} secs={nav.viewer.secs || 0} onClose={nav.closeViewer} />}
    </>
  );
}

function Root() {
  const { me, token, booting } = useApp();

  // register the service worker (installable app + notifications)
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  if (booting) return <div className="splash"><img src="/icon-192.png" alt="" /></div>;
  if (!token || !me || new URLSearchParams(location.search).has('reset')) return <Login />;
  return (
    <NavProvider>
      <CallProvider>
        <Main />
      </CallProvider>
    </NavProvider>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Root />
      <Toast />
    </AppProvider>
  );
}

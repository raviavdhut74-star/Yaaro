import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../store.jsx';
import { useNav } from '../nav.jsx';
import Icon from '../components/Icon.jsx';
import { ActionSheet, Avatar, Empty, useFilePicker } from '../components/ui.jsx';
import { useReport, useUpload } from '../components/hooks.jsx';
import ProfileMenu from '../components/ProfileMenu.jsx';

export function PostGrid({ posts, onOpen, onPin }) {
  const { api, t } = useApp();
  return (
    <div className="pGrid">
      {posts.map((p, i) => (
        <div className="pg" key={p.id} onClick={() => onOpen(i)}>
          {p.kind === 'video' ? <video src={api.abs(p.url)} muted preload="metadata" playsInline /> : <img src={api.abs(p.url)} alt="" loading="lazy" />}
          {p.kind === 'video' && <span className="pgIcon"><Icon name="video" size={14} /></span>}
          {onPin
            ? <button className={'pgPinBtn' + (p.pinned ? ' on' : '')} aria-label={p.pinned ? t('unpinPost') : t('pinPost')} onClick={(e) => { e.stopPropagation(); onPin(p); }}><Icon name="pin" size={14} fill={p.pinned} /></button>
            : p.pinned && <span className="pgPinBtn on static"><Icon name="pin" size={14} fill /></span>}
        </div>
      ))}
    </div>
  );
}

export default function Profile({ userId }) {
  const { t, api, me, setMe, rel, follows, toast, errText, ver, bump, refreshSocial } = useApp();
  const nav = useNav();
  const upload = useUpload();
  const [report, reportNode] = useReport();
  const id = userId || me.id;
  const mine = id === me.id;
  const [data, setData] = useState(null);
  const [posts, setPosts] = useState([]);
  const [tab, setTab] = useState('posts');
  const [menuOpen, setMenuOpen] = useState(false);
  const [more, setMore] = useState(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api.user(id);
      setData(d);
      if (mine) { setName(d.user.name); setBio(d.user.bio); }
      const r = await api.userPosts(id, tab === 'reels');
      setPosts(r.posts);
    } catch (e) { toast(errText(e)); if (!mine) nav.goTab('home'); }
  }, [api, id, mine, tab, toast, errText]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setData(null); }, [id]);
  useEffect(() => { load(); }, [load, ver, follows.length]);

  const photoPick = useFilePicker('image/*', async (f) => {
    const up = await upload(f);
    if (!up) return;
    try { const r = await api.updateMe({ avatarUrl: up.url }); setMe((m) => ({ ...m, ...r.user })); load(); refreshSocial(); } catch (e) { toast(errText(e)); }
  });

  const saveProfile = async () => {
    try { const r = await api.updateMe({ name, bio }); setMe((m) => ({ ...m, ...r.user })); nav.closeEditProfile(); refreshSocial(); load(); }
    catch (e) { toast(errText(e)); }
  };

  const toggleFollow = async () => {
    try {
      const rl = data.relation;
      if (rl.following || rl.requested) await api.unfollow(id); else await api.follow(id);
      await load(); refreshSocial();
    } catch (e) { toast(errText(e)); }
  };
  const toggleBlock = async () => {
    if (data.relation.blocked) { await api.unblock(id).catch((e) => toast(errText(e))); }
    else if (confirm(t('blockConfirm'))) { await api.block(id).catch((e) => toast(errText(e))); refreshSocial(); nav.goTab('home'); return; }
    load(); refreshSocial();
  };
  const openMore = () => {
    const u = data.user;
    const on = (k) => rel[k].includes(id);
    const flip = (k) => api.toggleRelation(k, id).then(refreshSocial).catch((e) => toast(errText(e)));
    setMore([
      [on('close') ? t('remove') + ' · ' + t('hubClose').slice(3) : t('add') + ' · ' + t('hubClose').slice(3), () => flip('close')],
      [on('muted') ? t('unmute') : t('mute'), () => flip('muted')],
      [on('restricted') ? t('unrestrict') : t('restrict'), () => flip('restricted')],
      [t('report'), () => report('user', id, id)],
      ...(data.relation.followsMe ? [[t('removeFollower'), () => api.removeFollower(id).then(() => { load(); refreshSocial(); }).catch((e) => toast(errText(e)))]] : []),
    ].filter((x) => x[1]));
    return u;
  };

  const pin = (p) => api.pinPost(p.id).then((r) => { toast(r.pinned ? t('pinnedToast') : t('unpinnedToast')); load(); }).catch((e) => toast(errText(e)));
  const openPost = (i) => nav.openViewer({
    index: i,
    items: posts.map((p) => ({
      url: p.url, kind: p.kind, title: (p.name || '') + (p.caption ? ' · ' + p.caption : ''),
      onDelete: mine ? () => api.deletePost(p.id).then(() => { bump(); load(); }).catch((e) => toast(errText(e))) : null,
    })),
  });

  if (!data) return <div className="screen"><Empty>{t('loading')}</Empty></div>;
  const u = data.user;
  const canMsg = !mine && (data.relation.following || data.relation.followsMe) && !data.relation.blocked;

  return (
    <div className="screen" id="prof">
      <div className="header igHead">
        {!mine && <button className="ib" onClick={() => nav.goTab('home')}><Icon name="back" /></button>}
        <div className="logoT grow">{u.username}</div>
        {mine && <button className="ib" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>}
      </div>
      <div className="scroll">
        <div className="pCard">
        <div className="pTop">
          <Avatar user={u} size={86} ring onClick={u.photo ? () => nav.openViewer({ items: [{ url: u.photo, kind: 'image', title: u.name }] }) : undefined} />
          <div className="pStats">
            <div><b>{data.counts.posts}</b>{t('statPosts')}</div>
            <div onClick={() => data.canSee && nav.openHub({ mode: 'followers', id })}><b>{data.counts.followers}</b>{t('statFollowers')}</div>
            <div onClick={() => data.canSee && nav.openHub({ mode: 'following', id })}><b>{data.counts.following}</b>{t('statFollowing')}</div>
          </div>
        </div>
        <div className="pInfo"><b>{u.name}</b>{u.private && ' 🔒'}<div>{u.bio}</div></div>
        <div className="pBtns">
          {mine && <button onClick={nav.openEditProfile}>{t('editProfile')}</button>}
          {mine && <button onClick={() => photoPick()}>{t('changePhoto')}</button>}
          {!mine && !data.relation.blocked && <button className={data.relation.following ? '' : 'primary'} onClick={toggleFollow}>{data.relation.following ? t('followingBtn') : data.relation.requested ? t('requested') : t('follow')}</button>}
          {canMsg && <button onClick={() => nav.openChat(u)}>{t('message')}</button>}
          {!mine && <button onClick={toggleBlock}>{data.relation.blocked ? t('unblock') : t('block')}</button>}
          {!mine && <button onClick={() => { openMore(); }}>⋯</button>}
        </div>
        </div>
        {nav.editProfile && mine && (
          <div className="profForm">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('namePh')} maxLength={30} />
            <input value={bio} onChange={(e) => setBio(e.target.value)} placeholder={t('bioPh')} maxLength={80} />
            <button className="nBtn" onClick={saveProfile}>{t('save')}</button>
          </div>
        )}
        <div className="pTabs">
          <button className={tab === 'posts' ? 'on' : ''} onClick={() => setTab('posts')}>{t('tabPosts')}</button>
          <button className={tab === 'reels' ? 'on' : ''} onClick={() => setTab('reels')}>{t('tabReels')}</button>
        </div>
        {!data.canSee && <Empty>🔒 {t('privateLocked')}</Empty>}
        {data.canSee && !posts.length && <Empty>{t('noPostsYet')}</Empty>}
        {data.canSee && <PostGrid posts={posts} onOpen={openPost} onPin={mine ? pin : undefined} />}
      </div>
      {menuOpen && <ProfileMenu onClose={() => setMenuOpen(false)} />}
      {more && <ActionSheet title={u.name} items={more} onClose={() => setMore(null)} />}
      {reportNode}
    </div>
  );
}

import React, { useState } from 'react';
import { useApp, THEMES } from '../store.jsx';
import { useNav } from '../nav.jsx';
import { ActionSheet, Sheet } from './ui.jsx';
import Icon from './Icon.jsx';
import { LANGUAGES } from '../shared/i18n/index.js';

/** The ☰ menu on my profile: account, privacy, appearance, language, logout. */
export default function ProfileMenu({ onClose }) {
  const { t, api, me, setMe, lang, setLang, themeKey, setThemeKey, dark, toggleDark, storyAud, setStoryAud, requests, notifs, toast, errText, logout, refreshSocial } = useApp();
  const nav = useNav();
  const [sub, setSub] = useState(null); // 'theme' | 'lang'
  const unread = notifs.filter((n) => !n.read).length;
  const hub = (mode) => () => nav.openHub(mode);

  const togglePrivate = async () => {
    try {
      const r = await api.updateMe({ isPrivate: !me.private });
      setMe((m) => ({ ...m, ...r.user }));
      refreshSocial();
      toast(t(r.user.private ? 'accountNowPrivate' : 'accountNowPublic'));
    } catch (e) { toast(errText(e)); }
  };
  const toggleAud = () => {
    const next = storyAud === 'close' ? 'all' : 'close';
    setStoryAud(next);
    toast(t('storyNowFor', { who: t(next === 'close' ? 'closeFriendsShort' : 'everyone') }));
  };
  const push = async () => {
    if (!('Notification' in window)) return toast(t('pushDenied'));
    const p = await Notification.requestPermission();
    toast(t(p === 'granted' ? 'pushOn' : 'pushDenied'));
  };
  const download = async () => {
    try {
      const data = await api.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'yaaro-data.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { toast(errText(e)); }
  };
  const deactivate = async () => {
    if (!confirm(t('deactivateConfirm'))) return;
    try { await api.deactivate(); logout(); } catch (e) { toast(errText(e)); }
  };

  const deleteAccount = async () => {
    if (!confirm(t('deleteConfirm'))) return;
    const password = prompt(t('deletePassword'));
    if (!password) return;
    try { await api.deleteAccount(password); logout(); } catch (e) { toast(errText(e)); }
  };

  if (sub === 'theme') {
    return (
      <Sheet title={t('themeTitle')} onClose={onClose}>
        <div className="themeGrid">
          {Object.entries(THEMES).map(([k, th]) => (
            <button key={k} className={'themeOpt' + (k === themeKey ? ' on' : '')} onClick={() => setThemeKey(k)}>
              <span className="sp" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.b})` }} />
              {th.n}
            </button>
          ))}
        </div>
      </Sheet>
    );
  }
  if (sub === 'lang') {
    return (
      <ActionSheet
        title={t('language')}
        onClose={onClose}
        items={LANGUAGES.map((l) => [(l.code === lang ? '✓ ' : '') + l.name, () => setLang(l.code)])}
      />
    );
  }

  const items = [
    [t('menuEdit'), () => nav.openEditProfile()],
    [t('menuLanguage'), () => setSub('lang'), true],
    [t('menuTheme'), () => setSub('theme'), true],
    [t('menuDark') + (dark ? ' ✓' : ''), toggleDark],
    [t('menuPush'), push],
    [t('menuActivity') + (unread ? ` (${unread})` : ''), hub('activity')],
    [t('menuRequests') + (requests.length ? ` (${requests.length})` : ''), hub('requests')],
    [t('menuPrivate', { state: t(me.private ? 'on' : 'off') }), togglePrivate],
    [t('menuStoryFor', { who: t(storyAud === 'close' ? 'closeFriendsShort' : 'everyone') }), toggleAud],
    [t('menuClose'), hub('close')],
    [t('menuLimits'), hub('limits')],
    [t('menuSaved'), hub('saved')],
    [t('menuHistory'), hub('history')],
    [t('menuBlocked'), hub('blocked')],
    [t('menuData'), download],
    [t('menuDeactivate'), deactivate],
    [t('menuDelete'), deleteAccount],
    [t('menuLogout'), () => confirm(t('logoutConfirm')) && logout()],
  ];

  // items च्या क्रमाने icons आणि गट
  const icons = ['edit', 'globe', 'palette', 'moon', 'phone', 'bell', 'user', 'lock', 'image', 'heart', 'mute', 'bookmark', 'clock', 'ban', 'download', 'pause', 'trash', 'logout'];
  const groups = [[0, 5], [5, 11], [11, 15], [15, 18]];

  return (
    <Sheet onClose={onClose}>
      <div className="menuList">
        {groups.map(([from, to]) => (
          <div className="mGroup" key={from}>
            {items.slice(from, to).map(([label, fn, keepOpen], k) => (
              <button key={from + k} className={'sheetBtn mRow' + (from + k === 16 ? ' danger' : '')} onClick={() => { if (!keepOpen) onClose(); fn(); }}>
                <span className="mIc"><Icon name={icons[from + k]} size={18} /></span>
                <span className="grow">{label.replace(/^[^\p{L}\p{N}]+/u, '')}</span>
                <span className="mGo">›</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

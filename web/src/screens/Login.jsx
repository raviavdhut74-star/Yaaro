import React, { useEffect, useState } from 'react';
import { useApp } from '../store.jsx';
import { LANGUAGES } from '../shared/i18n/index.js';

export function LanguageChips() {
  const { lang, setLang } = useApp();
  return (
    <div className="langChips">
      {LANGUAGES.map((l) => (
        <button key={l.code} className={l.code === lang ? 'on' : ''} onClick={() => setLang(l.code)}>{l.name}</button>
      ))}
    </div>
  );
}

export default function Login() {
  const { t, api, signIn, logout, errText, lang } = useApp();
  const resetToken = new URLSearchParams(location.search).get('reset');
  const [reg, setReg] = useState(false);
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(!!resetToken);

  useEffect(() => { setMsg({ text: '', ok: false }); }, [lang, reg]);
  const say = (text, ok = false) => setMsg({ text, ok });

  async function submit(e) {
    e && e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (resetting) {
        await api.reset(resetToken, pw);
        logout(); // जुना token आता चालत नाही
        history.replaceState(null, '', location.pathname);
        setResetting(false); setPw(''); say(t('resetDone'), true);
      } else if (reg) {
        if (!id.trim() || !pw) return say(t('e_missing_fields'));
        const r = await api.register({ email: id.trim(), password: pw, name, username, phone, lang });
        signIn(r.token, r.user);
      } else {
        if (!id.trim() || !pw) return say(t('e_missing_fields'));
        const r = await api.login(id.trim(), pw);
        signIn(r.token, r.user);
      }
    } catch (err) { say(errText(err)); }
    finally { setBusy(false); }
  }

  async function forgot() {
    if (!id.trim()) return say(t('enterIdFirst'));
    try { const r = await api.forgot(id.trim()); say(t('resetSent', { email: r.email }), true); }
    catch (err) { say(errText(err)); }
  }

  return (
    <div className="loginWrap">
      <form className="loginCard" onSubmit={submit}>
        <img className="loginLogo" src="/logo.svg" alt="" />
        <div className="loginTitle">{t('appName')}</div>
        <div className="loginTag">{t('tagline')}</div>
        <LanguageChips />
        {resetting ? (
          <input type="password" placeholder={t('newPassword')} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        ) : (
          <>
            <input type={reg ? 'email' : 'text'} placeholder={reg ? t('email') : t('loginId')} value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" />
            {reg && <input placeholder={t('yourName')} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />}
            {reg && <input placeholder={t('username')} value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" />}
            {reg && <input type="tel" placeholder={t('mobileOptional')} value={phone} onChange={(e) => setPhone(e.target.value)} />}
            <input type="password" placeholder={t('password')} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={reg ? 'new-password' : 'current-password'} />
          </>
        )}
        <button className="nBtn" disabled={busy}>{resetting ? t('setPassword') : reg ? t('register') : t('login')}</button>
        {!reg && !resetting && <button type="button" className="lnk" onClick={forgot}>{t('forgot')}</button>}
        {!resetting && <button type="button" className="lnk" onClick={() => setReg(!reg)}>{reg ? t('haveAccount') : t('newHere')}</button>}
        {reg && !resetting && (
          <div className="loginTag" style={{ fontSize: 12 }}>
            {t('agreePrefix')} <a href="/terms.html" target="_blank" rel="noreferrer">{t('terms')}</a> {t('andWord')} <a href="/privacy.html" target="_blank" rel="noreferrer">{t('privacy')}</a> {t('agreeSuffix')}
          </div>
        )}
        {msg.text && <div className={'loginErr' + (msg.ok ? ' ok' : '')}>{msg.text}</div>}
      </form>
    </div>
  );
}

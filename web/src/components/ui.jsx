import React, { useEffect, useRef } from 'react';
import { useApp, initials } from '../store.jsx';
import Icon from './Icon.jsx';

export function Avatar({ user, size = 42, ring = false, onClick }) {
  const { api } = useApp();
  const photo = user && user.photo;
  return (
    <span className={'avatar' + (ring ? ' ring' : '')} style={{ width: size, height: size, fontSize: size * 0.42 }} onClick={onClick}>
      {photo ? <img src={api.abs(photo)} alt="" /> : <b>{initials(user && user.name)}</b>}
    </span>
  );
}

/** Bottom sheet with a dimmed backdrop. */
export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheetBack" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet">
        {title && <div className="sheetTitle">{title}</div>}
        {children}
      </div>
    </div>
  );
}

/** List of buttons in a bottom sheet: items = [[label, fn], ...] */
export function ActionSheet({ title, items, onClose }) {
  const { t } = useApp();
  return (
    <Sheet title={title} onClose={onClose}>
      {items.map(([label, fn], i) => (
        <button key={i} className="sheetBtn" onClick={() => { onClose(); fn(); }}>{label}</button>
      ))}
      <button className="sheetBtn muted" onClick={onClose}>{t('cancel')}</button>
    </Sheet>
  );
}

export function Toast() {
  const { toastMsg } = useApp();
  return toastMsg ? <div className="toast">{toastMsg}</div> : null;
}

export function TopBar({ title, onBack, right }) {
  return (
    <div className="header">
      {onBack && <button className="ib" onClick={onBack} aria-label="back"><Icon name="back" /></button>}
      <div className="htitle grow">{title}</div>
      {right}
    </div>
  );
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

/** Renders text with clickable #hashtags and @mentions */
const TAG_SPLIT = /((?<![\p{L}\p{N}._])@(?=[a-z0-9._]{3,30})[a-z0-9_]+(?:\.[a-z0-9_]+)*|#[\p{L}\p{M}\p{N}_]+)/giu;
export function Tagged({ text, onTag, onMention }) {
  const parts = String(text || '').split(TAG_SPLIT);
  return (
    <>
      {parts.map((p, i) => {
        if (/^#[\p{L}\p{M}\p{N}_]+$/u.test(p)) {
          return <span key={i} className="hashtag" onClick={(e) => { e.stopPropagation(); onTag && onTag(p.slice(1).toLowerCase()); }}>{p}</span>;
        }
        if (/^@[a-z0-9._]{3,30}$/i.test(p) && onMention) {
          return <span key={i} className="hashtag mention" onClick={(e) => { e.stopPropagation(); onMention(p.slice(1).toLowerCase()); }}>{p}</span>;
        }
        return <React.Fragment key={i}>{p}</React.Fragment>;
      })}
    </>
  );
}

/** Pick files with a hidden <input>. Returns a function that opens the picker. */
export function useFilePicker(accept, onFile) {
  const ref = useRef(null);
  if (!ref.current && typeof document !== 'undefined') {
    const el = document.createElement('input');
    el.type = 'file';
    el.hidden = true;
    ref.current = el;
  }
  const cb = useRef(onFile);
  cb.current = onFile;
  useEffect(() => {
    const el = ref.current;
    document.body.appendChild(el);
    const h = () => { const f = el.files[0]; el.value = ''; if (f) cb.current(f); };
    el.addEventListener('change', h);
    return () => { el.removeEventListener('change', h); el.remove(); };
  }, []);
  return (opts = {}) => {
    const el = ref.current;
    el.accept = opts.accept || accept;
    if (opts.capture) el.setAttribute('capture', opts.capture); else el.removeAttribute('capture');
    el.click();
  };
}

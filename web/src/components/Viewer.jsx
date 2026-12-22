import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../store.jsx';
import Icon from './Icon.jsx';

/** Full-screen viewer used for stories, view-once snaps and saved/tag results.
 *  items: [{ url, kind: 'image'|'video', title, onShow(), onDelete() }]  secs: auto-close seconds for a single item (snaps) */
export default function Viewer({ items, index = 0, secs = 0, onClose }) {
  const { api } = useApp();
  const [i, setI] = useState(index);
  const [left, setLeft] = useState(secs);
  const timer = useRef(null);
  const it = items[i];

  const next = useCallback(() => {
    clearTimeout(timer.current);
    if (i + 1 >= items.length) onClose(); else setI(i + 1);
  }, [i, items.length, onClose]);

  useEffect(() => {
    if (!it) return undefined;
    if (it.onShow) it.onShow();
    clearTimeout(timer.current);
    if (secs) {
      setLeft(secs);
      const iv = setInterval(() => setLeft((n) => { if (n <= 1) { clearInterval(iv); onClose(); return 0; } return n - 1; }), 1000);
      return () => clearInterval(iv);
    }
    if (it.kind !== 'video') timer.current = setTimeout(next, 5000);
    else timer.current = setTimeout(next, 120000);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  if (!it) return null;
  return (
    <div className="overlay viewer" onClick={() => (items.length > 1 ? next() : onClose())}>
      <div className="viewTop">
        {items.length > 1 && <div className="bars">{items.map((_, k) => <span key={k} className={k <= i ? 'on' : ''} />)}</div>}
        <div className="viewTitle">{it.title}{secs ? ' · ' + left + 's' : ''}</div>
      </div>
      {it.kind === 'video'
        ? <video src={api.abs(it.url)} autoPlay playsInline controls={!secs} onEnded={next} onClick={(e) => e.stopPropagation()} />
        : <img src={api.abs(it.url)} alt="" />}
      {it.onDelete && (
        <button className="viewDel" onClick={(e) => { e.stopPropagation(); onClose(); it.onDelete(); }}><Icon name="trash" /></button>
      )}
      <button className="viewClose" onClick={(e) => { e.stopPropagation(); onClose(); }}><Icon name="close" /></button>
    </div>
  );
}

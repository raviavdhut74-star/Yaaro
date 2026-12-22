import React, { useCallback, useState } from 'react';
import { useApp } from '../store.jsx';
import { ActionSheet } from './ui.jsx';
import { useNav } from '../nav.jsx';
import { MAX_MB } from '../config.js';

/** upload(file) -> { url, kind } ; checks the size limit and shows errors */
export function useUpload() {
  const { api, t, toast, errText } = useApp();
  return useCallback(async (file) => {
    if (file.size > MAX_MB * 1024 * 1024) { toast(t('attachTooBig', { mb: MAX_MB })); return null; }
    try { return await api.upload(file); }
    catch (e) { toast(errText(e)); return null; }
  }, [api, t, toast, errText]);
}

/** const [report, node] = useReport();  report('post', id, ownerId);  {node} */
export function useReport() {
  const { api, t, toast, errText } = useApp();
  const [target, setTarget] = useState(null);
  const open = (type, targetId, targetUid) => setTarget({ type, targetId, targetUid });
  const node = target && (
    <ActionSheet
      title={t('reportTitle')}
      onClose={() => setTarget(null)}
      items={[['spam', 'rSpam'], ['abusive', 'rAbusive'], ['nudity', 'rNudity'], ['scam', 'rScam'], ['other', 'rOther']].map(([reason, key]) => [
        t(key),
        () => api.report({ ...target, reason }).then(() => toast(t('reportSent'))).catch((e) => toast(errText(e))),
      ])}
    />
  );
  return [open, node];
}

/** openMention('username') -> opens that person's profile (exact username match) */
export function useOpenMention() {
  const { api, toast, errText, t } = useApp();
  const nav = useNav();
  return useCallback(async (username) => {
    try {
      const r = await api.users(username);
      const u = r.users.find((x) => x.username === username);
      if (u) nav.openProfile(u.id); else toast(t('e_not_found'));
    } catch (e) { toast(errText(e)); }
  }, [api, nav, toast, errText, t]);
}

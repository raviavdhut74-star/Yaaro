import en from './en.js';
import mr from './mr.js';
import hi from './hi.js';

/** To add a language: copy en.js to e.g. gu.js, translate the values, then add one line here
 *  (and the code to the list in backend/src/routes/users.js if you want it saved on the account). */
export const LANGUAGES = [
  { code: 'mr', name: 'मराठी', locale: 'mr-IN', dict: mr },
  { code: 'en', name: 'English', locale: 'en-IN', dict: en },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN', dict: hi },
];
export const DEFAULT_LANG = 'mr';
export const isLang = (c) => LANGUAGES.some((l) => l.code === c);
export const localeOf = (c) => (LANGUAGES.find((l) => l.code === c) || LANGUAGES[0]).locale;

/** Make a translate function for a language: t('key', { name: 'Ravi' }) */
export function makeT(code) {
  const lang = LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
  return (key, vars) => {
    let s = lang.dict[key];
    if (s === undefined) s = en[key];
    if (s === undefined) return key;
    if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  };
}

/** Pick a first language from the phone / browser language list */
export function detectLang(list) {
  for (const l of list || []) {
    const c = String(l).slice(0, 2).toLowerCase();
    if (isLang(c)) return c;
  }
  return DEFAULT_LANG;
}

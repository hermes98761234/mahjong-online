// Language and theme (kept in the browser) and the help page.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FAAN } from '../domain/scoring.ts';
import { Control } from './Control.tsx';
import { DICTS, I18n, LANG_NAMES, useT, type Lang } from './i18n.ts';

const THEMES = ['auto', 'light', 'dark'] as const;
type Theme = (typeof THEMES)[number];
const SIZES = ['normal', 'large', 'huge'] as const; // larger text and tiles, for players who need them
type Size = (typeof SIZES)[number];
const after = <T,>(list: readonly T[], now: T) => list[(list.indexOf(now) + 1) % list.length];
export type Settings = {
  lang: Lang;
  theme: Theme;
  size: Size;
  setLang: (l: Lang) => void;
  setTheme: (t: Theme) => void;
  setSize: (s: Size) => void;
};

const initialLang = (): Lang => {
  const wanted = localStorage.getItem('mj-lang') ?? navigator.language.slice(0, 2);
  return wanted in DICTS ? (wanted as Lang) : 'en';
};

export function SettingsProvider({ children }: { children: (s: Settings) => ReactNode }) {
  const [lang, setLang] = useState(initialLang);
  const [theme, setTheme] = useState((localStorage.getItem('mj-theme') ?? 'auto') as Theme);
  const [size, setSize] = useState((localStorage.getItem('mj-size') ?? 'normal') as Size);
  useEffect(() => {
    localStorage.setItem('mj-size', size);
    document.documentElement.dataset.size = size;
  }, [size]);
  useEffect(() => {
    localStorage.setItem('mj-lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    localStorage.setItem('mj-theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return <I18n.Provider value={DICTS[lang]}>{children({ lang, theme, size, setLang, setTheme, setSize })}</I18n.Provider>;
}

export function SettingsBar({ lang, theme, size, setLang, setTheme, setSize }: Settings) {
  const t = useT();
  return (
    <span className="settings">
      <select aria-label={t.language} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
        {Object.entries(LANG_NAMES).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <Control
        type="button"
        icon={theme}
        label={`${t.theme}: ${t.themes[theme]}`}
        onClick={() => setTheme(after(THEMES, theme))}
      />
      <Control type="button" icon="size" label={`${t.size}: ${t.sizes[size]}`} onClick={() => setSize(after(SIZES, size))} />
    </span>
  );
}

// [faan, patterns worth that much], cheapest first.
const BY_VALUE = [...new Set(Object.values(FAAN))]
  .sort((a, b) => a - b)
  .map((faan) => [faan, (Object.keys(FAAN) as (keyof typeof FAAN)[]).filter((id) => FAAN[id] === faan)] as const);

/** A native dialog, so help opens over a running game. `#help` in the address opens it too. */
export function Help() {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (location.hash === '#help' && !ref.current!.open) ref.current!.showModal();
  }, []);
  return (
    <>
      <Control type="button" icon="help" label={t.help} onClick={() => ref.current!.showModal()} />
      <dialog ref={ref} className="help" aria-label={t.help}>
        <form method="dialog">
          <button>{t.close}</button>
        </form>
        <h2>{t.help}</h2>
        {t.guide.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            <ul>
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <h3>{t.faanTitle}</h3>
        <table>
          <tbody>
            {BY_VALUE.map(([faan, ids]) => (
              <tr key={faan}>
                <th>{faan}</th>
                <td>{ids.map((id) => t.yaku[id]).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </dialog>
    </>
  );
}

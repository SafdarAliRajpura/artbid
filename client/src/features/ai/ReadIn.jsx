import { useCallback, useState } from 'react';
import { cn } from '@/lib/cn';

/** The languages an artwork can be read in (each shown in its own script), English first. */
export const READING_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी', name: 'Hindi' },
  { code: 'gu', label: 'ગુજરાતી', name: 'Gujarati' },
  { code: 'mr', label: 'मराठी', name: 'Marathi' },
  { code: 'ta', label: 'தமிழ்', name: 'Tamil' },
  { code: 'bn', label: 'বাংলা', name: 'Bengali' },
];

const STORAGE_KEY = 'artbid_read_lang';
const known = (code) => READING_LANGUAGES.some((l) => l.code === code);

function stored() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return known(value) ? value : 'en';
  } catch {
    return 'en';
  }
}

/** The reader's chosen language, remembered across artworks and visits. */
export function useReadingLanguage() {
  const [lang, setLangState] = useState(stored);
  const setLang = useCallback((code) => {
    if (!known(code)) return;
    setLangState(code);
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // private mode: the choice just isn't remembered
    }
  }, []);
  return [lang, setLang];
}

/** "Read in: English · हिन्दी · ગુજરાતી …" with a note while the AI translates. */
export function ReadIn({ lang, onChange, status }) {
  const current = READING_LANGUAGES.find((l) => l.code === lang);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs">
      <span className="mr-1 text-fg-subtle" id="read-in-label">
        Read in
      </span>
      <div role="group" aria-labelledby="read-in-label" className="flex flex-wrap gap-1">
        {READING_LANGUAGES.map((l) => (
          <button
            key={l.code}
            type="button"
            lang={l.code}
            aria-pressed={l.code === lang}
            title={l.name}
            onClick={() => onChange(l.code)}
            className={cn(
              'rounded-full border px-2.5 py-1 transition-colors',
              l.code === lang
                ? 'border-accent/50 bg-accent-soft text-accent'
                : 'border-line text-fg-muted hover:border-accent/40 hover:text-fg'
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
      {lang !== 'en' && (
        <span className="text-fg-subtle" aria-live="polite">
          {status === 'loading'
            ? `Translating into ${current?.name}…`
            : status === 'error'
              ? "Couldn't translate just now, showing English"
              : 'Translated by AI'}
        </span>
      )}
    </div>
  );
}

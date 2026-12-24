import { en } from './en.js';
import { ru, type MessageKey } from './ru.js';
import { contractScenesRu } from './contracts.ru.js';
import { orderText } from './orders.ru.js';

type Locale = 'ru' | 'en';

const CATALOGUES: Readonly<Record<Locale, Readonly<Partial<Record<MessageKey, string>>>>> = {
  ru,
  en,
};
const STORAGE_KEY = 'warwrit.locale';

function isLocale(value: string | null | undefined): value is Locale {
  return value === 'ru' || value === 'en';
}

/** `?lang=en` wins and is remembered; otherwise the stored choice; Russian by default. */
function detectLocale(): Locale {
  if (typeof window === 'undefined') return 'ru';
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (isLocale(fromUrl)) {
      window.localStorage.setItem(STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(stored) ? stored : 'ru';
  } catch {
    return 'ru';
  }
}

const locale: Locale = detectLocale();

function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(ru, key);
}

/** Text for a key built from game IDs; undefined when no text is authored for it. */
export function lookup(key: MessageKey): string;
export function lookup(key: string): string | undefined;
export function lookup(key: string): string | undefined {
  return lookupForLocale(locale, key);
}

/** Fall back to the approved Russian source when an English translation is not authored yet. */
export function lookupForLocale(locale: Locale, key: string): string | undefined {
  if (!isMessageKey(key))
    return locale === 'ru' && Object.hasOwn(contractScenesRu, key)
      ? contractScenesRu[key]
      : orderText(key);
  return CATALOGUES[locale][key] ?? ru[key];
}

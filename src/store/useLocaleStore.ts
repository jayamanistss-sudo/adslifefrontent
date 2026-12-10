import { create } from 'zustand';

export type Locale = 'en' | 'ta';

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const STORAGE_KEY = 'adslife_locale';

function loadSavedLocale(): Locale {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'ta' ? 'ta' : 'en';
}

// Mirrors mobile's LocaleNotifier (core/i18n/app_locale.dart) — same
// 'en'/'ta' values, same persistence intent, so a vendor switching between
// web and mobile sees a consistent default (though the preference itself
// isn't synced server-side, just persisted per-device like on mobile).
export const useLocaleStore = create<LocaleState>((set) => ({
  locale: loadSavedLocale(),
  setLocale: (locale) => {
    localStorage.setItem(STORAGE_KEY, locale);
    set({ locale });
  },
}));

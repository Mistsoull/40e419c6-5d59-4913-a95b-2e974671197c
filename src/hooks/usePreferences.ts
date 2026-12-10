import { useEffect, useState } from 'react';
import { TRANSLATIONS, type Language, type ThemeMode } from '../i18n/translations';

const LANG_KEY = 'duo-call:lang';
const THEME_KEY = 'duo-call:theme';
const HEADPHONE_MIC_KEY = 'duo-call:headphone-phone-mic';

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'tr' || saved === 'de') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('de')) {
    return 'de';
  }
  return 'tr';
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function getInitialHeadphonePhoneMic(): boolean {
  try {
    return localStorage.getItem(HEADPHONE_MIC_KEY) === '1';
  } catch {
    return false;
  }
}

export function usePreferences() {
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [headphonePhoneMic, setHeadphonePhoneMic] = useState<boolean>(getInitialHeadphonePhoneMic);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // ignore
    }
    document.documentElement.lang = language;
    document.title = TRANSLATIONS[language].pageTitle;
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#09090b' : '#f4f4f5');
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(HEADPHONE_MIC_KEY, headphonePhoneMic ? '1' : '0');
    } catch {
      // ignore
    }
  }, [headphonePhoneMic]);

  return {
    language,
    setLanguage,
    theme,
    setTheme,
    headphonePhoneMic,
    setHeadphonePhoneMic,
    t: TRANSLATIONS[language],
  };
}

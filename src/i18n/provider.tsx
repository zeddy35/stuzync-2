"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { dictionaries, type Dictionary, type Locale } from "./dictionaries";

/** Kullanıcının tercihi: belirli bir dil ya da "system" (cihaz dili). */
export type LocalePreference = Locale | "system";

const STORAGE_KEY = "stuzync.locale";

function systemLocale(): Locale {
  if (typeof navigator === "undefined") return "tr";
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  // Cihazın dil listesinde Türkçe öndeyse Türkçe, değilse İngilizce.
  for (const l of langs) {
    const base = l.toLowerCase().split("-")[0];
    if (base === "tr") return "tr";
    if (base === "en") return "en";
  }
  return "en";
}

function readPreference(): LocalePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "tr" || v === "en" || v === "system") return v;
  } catch {
    // Gizli sekme vb. durumlarda localStorage erişilemeyebilir.
  }
  return "system";
}

interface I18nState {
  locale: Locale;
  preference: LocalePreference;
  setPreference: (p: LocalePreference) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Sunucuda ve ilk çizimde Türkçe; tarayıcıda tercih/cihaz diline göre güncellenir.
  const [preference, setPref] = useState<LocalePreference>("system");
  const [locale, setLocale] = useState<Locale>("tr");

  useEffect(() => {
    const p = readPreference();
    setPref(p);
    setLocale(p === "system" ? systemLocale() : p);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setPreference = useCallback((p: LocalePreference) => {
    setPref(p);
    setLocale(p === "system" ? systemLocale() : p);
    try {
      localStorage.setItem(STORAGE_KEY, p);
    } catch {
      // yok say
    }
  }, []);

  const value = useMemo(
    () => ({ locale, preference, setPreference, t: dictionaries[locale] }),
    [locale, preference, setPreference],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nState {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n, I18nProvider içinde kullanılmalı.");
  return ctx;
}

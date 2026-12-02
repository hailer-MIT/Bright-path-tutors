import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { am } from "./i18n-am";

export type Lang = "en" | "am";
const STORAGE_KEY = "raey-lang";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (en: string) => string };
const LangContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (s) => s });

export function translate(lang: Lang, en: string): string {
  return lang === "am" ? (am[en] ?? en) : en;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "am" || saved === "en") setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem(STORAGE_KEY, l);
  }, []);
  const t = useCallback((en: string) => translate(lang, en), [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

/** Inline translation: <T>English text</T> */
export function T({ children }: { children: string }) {
  return <>{useLang().t(children)}</>;
}

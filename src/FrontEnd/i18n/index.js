import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import el from "./el.json";
import en from "./en.json";

export const LANGUAGES = ["el", "en"];

//Greek is the default for first-time visitors whatever the browser language is: the detector only reads the
//choice saved by the ΕΛ/EN toggle (localStorage "lang") and otherwise falls back to "el"
i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: { el: { translation: el }, en: { translation: en } },
        supportedLngs: LANGUAGES,
        fallbackLng: "el",
        load: "languageOnly",
        detection: {
            order: ["localStorage"],
            lookupLocalStorage: "lang",
            caches: ["localStorage"],
        },
        interpolation: { escapeValue: false }, //React already escapes
    });

//keep <html lang> in sync so screen readers, hyphenation and the browser's translate prompt see the right language
const syncHtmlLang = (lng) => { document.documentElement.lang = lng; };
syncHtmlLang(i18n.resolvedLanguage);
i18n.on("languageChanged", syncHtmlLang);

export default i18n;

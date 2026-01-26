import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "../locales/en.json";
import es from "../locales/es.json";

const LANGUAGE_KEY = "user-language";

const resources = {
    en: { translation: en },
    es: { translation: es },
};

export const initI18n = async () => {
    try {
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);

        // If language is saved, use it. Otherwise, use device locale (fallback to 'es')
        const languageToUse = savedLanguage || "es"; // Force ES for development/testing if user prefers

        await i18n.use(initReactI18next).init({
            resources,
            lng: languageToUse,
            fallbackLng: "es",
            interpolation: {
                escapeValue: false,
            },
            compatibilityJSON: 'v4', // For Android compatibility
        });

        console.log("i18n initialized:", {
            language: i18n.language,
            hasChangeLanguage: typeof i18n.changeLanguage === 'function'
        });

        return languageToUse;
    } catch (error) {
        console.error("Error initializing i18n:", error);
        // Fallback init in case of error
        if (!i18n.isInitialized) {
            await i18n.use(initReactI18next).init({
                resources,
                lng: "es",
                fallbackLng: "es",
                interpolation: { escapeValue: false },
                compatibilityJSON: 'v4',
            });
        }
        return "es";
    }
};

export const changeLanguage = async (lang: "es" | "en") => {
    if (i18n && typeof i18n.changeLanguage === 'function') {
        await i18n.changeLanguage(lang);
    } else {
        console.error("i18n.changeLanguage is not available!", i18n);
        // Fallback: modify language property directly if possible, though not recommended
    }
    await AsyncStorage.setItem(LANGUAGE_KEY, lang);
};

export default i18n;

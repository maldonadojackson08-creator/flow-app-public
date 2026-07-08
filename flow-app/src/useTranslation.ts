import { useStore } from "./store/useStore";
import { translations, type TranslationKey } from "./translations";

export function useTranslation() {
  const language = useStore((state) => state.language);

  const t = (key: TranslationKey | string): string => {
    // Fallback to English key name if not found for some reason, to avoid breaking
    if (key in translations[language]) {
      return translations[language][key as TranslationKey];
    }
    return key; // return key as fallback
  };

  return { t, language };
}

import { commonCopy } from './en/common';
import { marketingCopy } from './en/marketing';

export type SupportedLocale = 'en';

const dictionaries = {
  en: {
    common: commonCopy,
    marketing: marketingCopy,
  },
} as const;

export function getDictionary(locale: SupportedLocale = 'en') {
  return dictionaries[locale];
}


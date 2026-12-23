import { commonCopy } from './en/common';
import { marketingCopy } from './en/marketing';
import { commonCopyId } from './id/common';
import { marketingCopyId } from './id/marketing';

export type SupportedLocale = 'en' | 'id';

const dictionaries = {
  en: {
    common: commonCopy,
    marketing: marketingCopy,
  },
  id: {
    common: commonCopyId,
    marketing: marketingCopyId,
  },
} as const;

export function getDictionary(locale: SupportedLocale = 'en') {
  return dictionaries[locale] ?? dictionaries.en;
}

import { commonCopy } from './en/common';
import { marketingCopy } from './en/marketing';
import { pagesCopyEn } from './en/pages';
import { commonCopyId } from './id/common';
import { marketingCopyId } from './id/marketing';
import { pagesCopyId } from './id/pages';

export type SupportedLocale = 'en' | 'id';

const dictionaries = {
  en: {
    common: commonCopy,
    marketing: marketingCopy,
    pages: pagesCopyEn,
  },
  id: {
    common: commonCopyId,
    marketing: marketingCopyId,
    pages: pagesCopyId,
  },
} as const;

export function getDictionary(locale: SupportedLocale = 'en') {
  return dictionaries[locale] ?? dictionaries.en;
}

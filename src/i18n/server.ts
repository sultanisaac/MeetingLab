import { cookies } from 'next/headers';
import type { SupportedLocale } from './index';

export const LOCALE_COOKIE_NAME = 'ml_locale';

export async function getServerLocale(): Promise<SupportedLocale> {
  const store = await cookies();
  const raw = store.get(LOCALE_COOKIE_NAME)?.value;
  return raw === 'id' ? 'id' : 'en';
}


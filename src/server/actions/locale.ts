'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import type { SupportedLocale } from '@/i18n';
import { LOCALE_COOKIE_NAME } from '@/i18n/server';

export async function setLocaleAction(locale: SupportedLocale): Promise<{ ok: true; locale: SupportedLocale }> {
  const safeLocale: SupportedLocale = locale === 'id' ? 'id' : 'en';
  const store = await cookies();
  store.set(LOCALE_COOKIE_NAME, safeLocale, {
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: false,
  });
  revalidatePath('/', 'layout');
  return { ok: true, locale: safeLocale };
}


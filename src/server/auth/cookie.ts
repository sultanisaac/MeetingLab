import type { UserRole } from '@/domain/schemas';

export interface SignedSessionCookiePayload {
  token: string;
  userId: string;
  role: UserRole;
  companyId: string | null;
  exp: number; // epoch ms
}

function getSecret(): string {
  return process.env.SESSION_SECRET || 'meetinglab-dev-session-secret-change-in-production';
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signSessionCookie(payload: SignedSessionCookiePayload): Promise<string> {
  const enc = new TextEncoder();
  const body = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getSecret());
  const sigBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const sig = toBase64Url(new Uint8Array(sigBuffer));
  return `${body}.${sig}`;
}

export async function verifySessionCookie(
  rawCookie: string | undefined,
): Promise<SignedSessionCookiePayload | null> {
  if (!rawCookie) return null;
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const enc = new TextEncoder();
    const key = await importHmacKey(getSecret());
    const sigBytes = fromBase64Url(sig);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      enc.encode(body),
    );
    if (!valid) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(body));
    const parsed = JSON.parse(decoded) as SignedSessionCookiePayload;
    if (!parsed.token || !parsed.userId || !parsed.role || !parsed.exp) return null;
    if (Date.now() >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}


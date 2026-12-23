import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { getCurrentAuth } from '@/server/auth/session';
import { getAppConfig } from '@/server/config';

export const maxDuration = 30;

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (safely within Vercel 4.5 MB request body limit)

function sanitizeStem(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const clean = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return clean || 'room-photo';
}

export async function POST(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }
  if (auth.user.role !== 'admin') {
    return NextResponse.json({ ok: false, error: 'Admin access required.' }, { status: 403 });
  }

  const config = getAppConfig();
  if (!config.useVercelBlob) {
    return NextResponse.json(
      {
        ok: false,
        fallbackRequired: true,
        error: 'Vercel Blob is not configured (BLOB_READ_WRITE_TOKEN missing).',
      },
      { status: 501 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid multipart upload.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: 'No image file provided.' }, { status: 400 });
  }

  const ext = ALLOWED_MIME_EXT[file.type];
  if (!ext) {
    return NextResponse.json(
      { ok: false, error: 'Unsupported format. Please upload a JPG, PNG, WebP, or AVIF image.' },
      { status: 400 },
    );
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'Image must be under 4 MB.' },
      { status: 400 },
    );
  }

  const rawFolder = formData.get('folder');
  const folder = rawFolder === 'mail' ? 'mail' : 'rooms';

  const safeStem = sanitizeStem(file.name);
  const rand = crypto.randomBytes(5).toString('hex');
  const pathname = `meetinglab/${folder}/${safeStem}-${rand}.${ext}`;

  try {
    const blob = await put(pathname, file, {
      access: 'public',
      addRandomSuffix: false,
      contentType: file.type,
    });

    return NextResponse.json({
      ok: true,
      url: blob.url,
      pathname: blob.pathname,
      sizeBytes: file.size,
      storage: 'vercel_blob',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Vercel Blob upload failed.';
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }
}


export interface CompressedImageResult {
  dataUrl: string;
  kbSize: number;
  width: number;
  height: number;
}

const MAX_WIDTH = 960;
const MAX_HEIGHT = 640;
const TARGET_MAX_CHARS = 240_000; // ~180 KB decoded binary, well within Redis & Server Action limits

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes and compresses a user-uploaded photo in the browser so it stores fast
 * and reliably in Upstash Redis (Option A) without requiring external blob storage.
 */
export async function compressRoomPhotoFile(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Original image is larger than 12 MB. Please choose a smaller photo.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth, MAX_HEIGHT / img.naturalHeight);
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image compression.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP when supported, falling back to JPEG
  const testWebp = canvas.toDataURL('image/webp', 0.8);
  const mime = testWebp.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';

  let dataUrl = '';
  for (const quality of [0.82, 0.72, 0.62, 0.5]) {
    dataUrl = canvas.toDataURL(mime, quality);
    if (dataUrl.length <= TARGET_MAX_CHARS) break;
  }

  if (dataUrl.length > TARGET_MAX_CHARS) {
    // Downscale once more if image is unusually noisy
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(1, Math.round(width * 0.75));
    smallerCanvas.height = Math.max(1, Math.round(height * 0.75));
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL(mime, 0.62);
    }
  }

  if (dataUrl.length > 300_000) {
    throw new Error('Compressed image is still too large. Please try a simpler or smaller photo.');
  }

  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  return {
    dataUrl,
    kbSize: Math.max(1, Math.round(approxBytes / 1024)),
    width,
    height,
  };
}

/**
 * Downscales very large (>4 MB) camera photos to a crisp 1600px WebP/JPEG File
 * before uploading to Vercel Blob so huge phone photos never hit serverless body limits.
 */
export async function optimizePhotoForBlobUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, WebP, or AVIF image file.');
  }
  const FOUR_MB = 4 * 1024 * 1024;
  if (
    file.size <= FOUR_MB &&
    ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)
  ) {
    return file;
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const scale = Math.min(1, 1600 / img.naturalWidth, 1200 / img.naturalHeight);
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image optimization.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', 0.86),
  );
  if (!blob) {
    throw new Error('Could not optimize oversized image.');
  }
  const stem = file.name.replace(/\.[^.]+$/, '') || 'room-photo';
  return new File([blob], `${stem}.webp`, { type: blob.type || 'image/webp' });
}


'use client';

import * as React from 'react';
import Image from 'next/image';
import type { Room } from '@/domain/schemas';
import { isCustomImageSrc, ROOM_PRESET_IMAGES, resolveRoomImageSrc } from '@/domain/rooms';
import { cn } from '@/lib/utils';

export function RoomImage({
  room,
  alt,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  priority = false,
  className,
}: {
  room: Pick<Room, 'imageVariant' | 'imageUrl' | 'name'>;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const resolvedSrc = resolveRoomImageSrc(room);
  const fallbackSrc = ROOM_PRESET_IMAGES[room.imageVariant]?.src ?? ROOM_PRESET_IMAGES.boardroom.src;
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const effectiveSrc = failedSrc === resolvedSrc ? fallbackSrc : resolvedSrc;

  if (isCustomImageSrc(effectiveSrc)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={effectiveSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailedSrc(resolvedSrc)}
        className={cn('h-full w-full object-cover', className)}
      />
    );
  }

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      fill
      priority={priority}
      sizes={sizes}
      className={cn('object-cover', className)}
    />
  );
}


'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  HERO_VIDEO_BUFFER_TIMEOUT_MS,
  shouldUseHeroVideo,
  type NetworkInfoSnapshot,
} from '@/lib/network-media';

interface BrowserNetworkInformation extends EventTarget, NetworkInfoSnapshot {}

interface NavigatorWithConnection extends Navigator {
  connection?: BrowserNetworkInformation;
  mozConnection?: BrowserNetworkInformation;
  webkitConnection?: BrowserNetworkInformation;
}

function getNavigatorConnection(): BrowserNetworkInformation | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as NavigatorWithConnection;
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

export function HeroMediaBackground({
  imageSrc,
  videoSrc,
  imageAlt,
}: {
  imageSrc: string;
  videoSrc: string;
  imageAlt: string;
}) {
  const [allowVideo, setAllowVideo] = React.useState(false);
  const [videoPlaying, setVideoPlaying] = React.useState(false);
  const [failedOrTimedOut, setFailedOrTimedOut] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  React.useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = getNavigatorConnection();

    const evaluate = () => {
      const canStream = shouldUseHeroVideo({
        prefersReducedMotion: motionQuery.matches,
        online: typeof navigator === 'undefined' ? true : navigator.onLine,
        connection: connection
          ? {
              saveData: connection.saveData,
              effectiveType: connection.effectiveType,
              downlink: connection.downlink,
              rtt: connection.rtt,
            }
          : null,
      });

      setAllowVideo(canStream);
      if (!canStream) {
        setVideoPlaying(false);
      }
    };

    evaluate();

    motionQuery.addEventListener('change', evaluate);
    window.addEventListener('online', evaluate);
    window.addEventListener('offline', evaluate);
    connection?.addEventListener?.('change', evaluate);

    return () => {
      motionQuery.removeEventListener('change', evaluate);
      window.removeEventListener('online', evaluate);
      window.removeEventListener('offline', evaluate);
      connection?.removeEventListener?.('change', evaluate);
    };
  }, []);

  // Live buffer-speed safeguard: if the video does not begin playing within 3.5s
  // (e.g. flaky Wi-Fi or Safari/Firefox on a slow connection), abort and stay on the crisp photo.
  React.useEffect(() => {
    if (!allowVideo || failedOrTimedOut || videoPlaying) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setFailedOrTimedOut(true);
      setVideoPlaying(false);
    }, HERO_VIDEO_BUFFER_TIMEOUT_MS);

    return () => window.clearTimeout(timeoutId);
  }, [allowVideo, failedOrTimedOut, videoPlaying]);

  // Attempt playback programmatically on mount in case the browser delays autoplay
  React.useEffect(() => {
    if (!allowVideo || failedOrTimedOut) return;
    const video = videoRef.current;
    if (!video) return;

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay blocked (e.g. strict battery saver mode) — silently stay on crisp photo
        setFailedOrTimedOut(true);
        setVideoPlaying(false);
      });
    }
  }, [allowVideo, failedOrTimedOut]);

  const shouldRenderVideo = allowVideo && !failedOrTimedOut;

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden bg-ink"
      data-testid="hero-media-background"
      data-media-mode={videoPlaying ? 'video' : 'image'}
    >
      {/* Always-present optimized still photograph (instant LCP + slow-connection fallback) */}
      <Image
        src={imageSrc}
        alt={imageAlt}
        fill
        priority
        quality={85}
        sizes="100vw"
        className="object-cover object-center"
      />

      {/* Progressive streaming ambient video — mounted only on good connections & non-reduced-motion */}
      {shouldRenderVideo ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={imageSrc}
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setVideoPlaying(true)}
          onError={() => {
            setFailedOrTimedOut(true);
            setVideoPlaying(false);
          }}
          onStalled={() => {
            if (!videoPlaying) {
              setFailedOrTimedOut(true);
            }
          }}
          className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ease-out ${
            videoPlaying ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      ) : null}

      {/* Editorial architectural scrim: keeps the sunlit Jakarta skyline & walnut table vivid
          while guaranteeing crisp WCAG AA/AAA white headline contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(13, 19, 24, 0.62) 0%, rgba(13, 19, 24, 0.42) 45%, rgba(13, 19, 24, 0.56) 80%, rgba(13, 19, 24, 0.72) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 32%, rgba(13, 19, 24, 0.34) 0%, rgba(13, 19, 24, 0) 75%)',
        }}
      />
    </div>
  );
}


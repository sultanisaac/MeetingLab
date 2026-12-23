export interface NetworkInfoSnapshot {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

export interface HeroVideoDecisionInput {
  prefersReducedMotion: boolean;
  online?: boolean;
  connection?: NetworkInfoSnapshot | null;
}

/**
 * Minimum connection thresholds required before streaming the hero background video.
 * Visitors below these thresholds stay on the lightweight Next.js-optimized still image.
 */
export const HERO_VIDEO_MIN_DOWNLINK_MBPS = 2.5;
export const HERO_VIDEO_MAX_RTT_MS = 350;
export const HERO_VIDEO_BUFFER_TIMEOUT_MS = 3500;

/**
 * Pure decision helper: determines whether the visitor's connection and accessibility
 * preferences support streaming the hero background video instead of the static photo.
 */
export function shouldUseHeroVideo({
  prefersReducedMotion,
  online = true,
  connection,
}: HeroVideoDecisionInput): boolean {
  if (prefersReducedMotion || !online) {
    return false;
  }

  if (!connection) {
    // Browsers without Network Information API (e.g. Safari/Firefox) try video
    // guarded by the runtime buffer timeout & stalled/error fallback.
    return true;
  }

  if (connection.saveData) {
    return false;
  }

  if (connection.effectiveType && connection.effectiveType !== '4g') {
    return false;
  }

  if (typeof connection.downlink === 'number' && connection.downlink < HERO_VIDEO_MIN_DOWNLINK_MBPS) {
    return false;
  }

  if (typeof connection.rtt === 'number' && connection.rtt > HERO_VIDEO_MAX_RTT_MS) {
    return false;
  }

  return true;
}


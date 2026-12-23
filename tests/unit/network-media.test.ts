import { describe, expect, it } from 'vitest';
import { shouldUseHeroVideo } from '@/lib/network-media';

describe('shouldUseHeroVideo (connection-aware hero background)', () => {
  it('streams video on a fast 4G connection without reduced motion', () => {
    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: false,
        online: true,
        connection: {
          saveData: false,
          effectiveType: '4g',
          downlink: 10,
          rtt: 50,
        },
      }),
    ).toBe(true);
  });

  it('falls back to static image on slow-2g, 2g, or 3g connections', () => {
    for (const effectiveType of ['slow-2g', '2g', '3g']) {
      expect(
        shouldUseHeroVideo({
          prefersReducedMotion: false,
          online: true,
          connection: { effectiveType, downlink: 5, rtt: 100, saveData: false },
        }),
      ).toBe(false);
    }
  });

  it('falls back to static image when Data Saver is enabled', () => {
    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: false,
        online: true,
        connection: { effectiveType: '4g', downlink: 10, rtt: 40, saveData: true },
      }),
    ).toBe(false);
  });

  it('falls back to static image when downlink is weak or latency (rtt) is high', () => {
    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: false,
        online: true,
        connection: { effectiveType: '4g', downlink: 1.5, rtt: 80, saveData: false },
      }),
    ).toBe(false);

    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: false,
        online: true,
        connection: { effectiveType: '4g', downlink: 10, rtt: 500, saveData: false },
      }),
    ).toBe(false);
  });

  it('falls back to static image when reduced motion is preferred or offline', () => {
    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: true,
        online: true,
        connection: { effectiveType: '4g', downlink: 10, rtt: 40, saveData: false },
      }),
    ).toBe(false);

    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: false,
        online: false,
        connection: { effectiveType: '4g', downlink: 10, rtt: 40, saveData: false },
      }),
    ).toBe(false);
  });

  it('allows video attempt (guarded by runtime timeout) when Network Information API is unavailable', () => {
    expect(
      shouldUseHeroVideo({
        prefersReducedMotion: false,
        online: true,
        connection: null,
      }),
    ).toBe(true);
  });
});


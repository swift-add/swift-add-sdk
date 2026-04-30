'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAd402Context } from '../components/Ad402Provider';
import { retryAsync, trackAdEvent } from '../utils';
import {
  Ad402Error,
  AdData,
  QueueInfo,
  UseAd402SlotReturn,
} from '../types';

/**
 * Options accepted by {@link useAd402Slot}.
 */
export interface UseAd402SlotOptions {
  /** Unique identifier for the ad slot (required). */
  slotId: string;
  /** Optional bid/purchase price hint forwarded to the checkout URL. */
  price?: string;
  /** Optional slot size hint forwarded to the checkout URL. */
  size?: string;
  /** Number of retry attempts for the ad-data fetch. Default: `3`. */
  retries?: number;
  /** Initial backoff delay (ms) between retries. Default: `500`. */
  retryDelayMs?: number;
  /** Backoff factor (multiplier per attempt). Default: `2`. */
  retryFactor?: number;
  /**
   * Whether to fire {@link trackAdEvent} `view` events when the slot becomes
   * visible. Defaults to `true`. Requires a browser with IntersectionObserver.
   */
  trackViews?: boolean;
}

/**
 * `useAd402Slot` is the headless data hook backing the {@link UseAd402SlotReturn}
 * public type. It encapsulates the same data-fetching, retry, network-status
 * and queue-tracking logic used by the visual `<Ad402Slot />` component, so
 * consumers can build fully custom slot UIs without reimplementing the
 * fetch/retry/abort machinery.
 *
 * Provides:
 *   - `adData` and `queueInfo` populated from the Ad402 API
 *   - `isLoading` and `error` state for rendering
 *   - `refresh()` — re-fetch ad data on demand
 *   - `purchase(bidAmount?)` — open the checkout URL in a new tab
 *
 * Implementation notes:
 *   - Uses a single {@link AbortController} shared by the in-flight retry
 *     loop, and aborts on unmount or when `slotId` changes — preventing the
 *     "setState on unmounted component" warning and a real network-leak that
 *     occurs when consumers mount/unmount slots quickly (e.g. in carousels).
 *   - Wires up `online`/`offline` listeners and surfaces a `NETWORK_ERROR`
 *     {@link Ad402Error} with `code: 'NETWORK_OFFLINE'` when offline.
 *   - Optionally fires a single `view` analytics event (via
 *     {@link trackAdEvent}) the first time the consumer's container becomes
 *     visible. Pass the returned `slotRef` to the wrapping element to enable.
 *
 * @example
 * ```tsx
 * const { adData, isLoading, error, refresh, purchase, slotRef } =
 *   useAd402Slot({ slotId: 'homepage-banner', price: '1.00', size: 'banner' });
 * ```
 */
export const useAd402Slot = (
  options: UseAd402SlotOptions
): UseAd402SlotReturn & { slotRef: React.RefObject<HTMLDivElement | null> } => {
  const {
    slotId,
    price,
    size,
    retries = 3,
    retryDelayMs = 500,
    retryFactor = 2,
    trackViews = true,
  } = options;

  if (!slotId) {
    throw new Error('useAd402Slot: `slotId` is required');
  }

  const { config, apiBaseUrl } = useAd402Context();

  const [adData, setAdData] = useState<AdData | null>(null);
  const [queueInfo, setQueueInfo] = useState<QueueInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Ad402Error | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const viewedRef = useRef(false);
  const isMountedRef = useRef(true);

  // ─── Network status (online/offline) ───────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const flagOffline = () => {
      if (!isMountedRef.current) return;
      setError({
        type: 'NETWORK_ERROR',
        code: 'NETWORK_OFFLINE',
        message: 'No internet connection',
      });
    };

    window.addEventListener('offline', flagOffline);
    return () => {
      window.removeEventListener('offline', flagOffline);
    };
  }, []);

  // ─── Fetcher ───────────────────────────────────────────────────────────
  const fetchAdData = useCallback(async () => {
    // Abort any in-flight request for the previous slotId / refresh call.
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (isMountedRef.current) {
      setIsLoading(true);
      setError(null);
    }

    try {
      const response = await retryAsync(
        async () => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            const offlineErr = new Error('NETWORK_OFFLINE');
            (offlineErr as { status?: number }).status = 0;
            throw offlineErr;
          }
          const res = await fetch(`${apiBaseUrl}/api/ads/${slotId}`, {
            signal: controller.signal,
          });
          if (!res.ok) {
            const fetchErr = new Error(`Failed to fetch ad data: ${res.status}`);
            (fetchErr as { status?: number }).status = res.status;
            throw fetchErr;
          }
          return res;
        },
        {
          retries,
          delay: retryDelayMs,
          factor: retryFactor,
          signal: controller.signal,
        }
      );

      if (!isMountedRef.current) return;
      const data = (await response.json()) as AdData;
      setAdData(data);
    } catch (err) {
      if (!isMountedRef.current) return;
      // AbortError is expected on unmount/refresh — don't surface it.
      if ((err as { name?: string })?.name === 'AbortError') return;

      const isOffline = err instanceof Error && err.message === 'NETWORK_OFFLINE';
      setError({
        type: isOffline ? 'NETWORK_ERROR' : 'API_ERROR',
        code: isOffline ? 'NETWORK_OFFLINE' : 'FETCH_ERROR',
        message: isOffline
          ? 'No internet connection'
          : err instanceof Error
            ? err.message
            : 'Failed to fetch ad data',
        details: err,
        originalError: err,
      });
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [apiBaseUrl, slotId, retries, retryDelayMs, retryFactor]);

  const fetchQueueInfo = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/api/queue-info/${slotId}`);
      if (!res.ok) return;
      const info = (await res.json()) as QueueInfo;
      if (isMountedRef.current) setQueueInfo(info);
    } catch {
      // Queue info is best-effort; never raise from this hook.
    }
  }, [apiBaseUrl, slotId]);

  // ─── Lifecycle ─────────────────────────────────────────────────────────
  useEffect(() => {
    isMountedRef.current = true;
    void fetchAdData();
    void fetchQueueInfo();

    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, [fetchAdData, fetchQueueInfo]);

  // ─── Viewability tracking (optional) ───────────────────────────────────
  useEffect(() => {
    if (!trackViews) return;
    if (typeof window === 'undefined') return;
    if (typeof IntersectionObserver === 'undefined') return;

    const node = slotRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !viewedRef.current) {
            viewedRef.current = true;
            try {
              trackAdEvent('view', slotId, config.websiteId);
            } catch {
              // trackAdEvent is best-effort; never raise from this hook.
            }
            observer.disconnect();
          }
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [trackViews, slotId, config.websiteId]);

  // ─── Public API ────────────────────────────────────────────────────────
  const refresh = useCallback(async () => {
    viewedRef.current = false; // allow another `view` event after a refresh
    await fetchAdData();
  }, [fetchAdData]);

  const purchase = useCallback(
    async (bidAmount?: string) => {
      if (typeof window === 'undefined') {
        throw new Error('useAd402Slot.purchase can only run in the browser');
      }
      const params = new URLSearchParams({
        slotId,
        ...(price ? { price } : {}),
        ...(size ? { size } : {}),
        websiteId: config.websiteId,
        walletAddress: config.walletAddress,
        ...(bidAmount ? { bidAmount } : {}),
      });
      try {
        trackAdEvent('click', slotId, config.websiteId, { bidAmount });
      } catch {
        // analytics best-effort
      }
      window.open(`${apiBaseUrl}/checkout?${params.toString()}`, '_blank', 'noopener,noreferrer');
    },
    [apiBaseUrl, slotId, price, size, config.websiteId, config.walletAddress]
  );

  return {
    adData,
    queueInfo,
    isLoading,
    error,
    refresh,
    purchase,
    slotRef,
  };
};

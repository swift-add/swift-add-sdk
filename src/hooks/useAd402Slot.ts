/**
 * useAd402Slot — React hook for managing a single ad slot lifecycle.
 *
 * Provides ad data, queue info, loading/error state, and purchase/refresh actions.
 * Implements the UseAd402SlotReturn interface defined in src/types/index.ts.
 *
 * Usage:
 *   const { adData, queueInfo, isLoading, error, refresh, purchase } = useAd402Slot({
 *     slotId: 'header-banner',
 *     apiBaseUrl: 'https://ad402.io',
 *     pollInterval: 30000,
 *   });
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { AdData, QueueInfo, Ad402Error, UseAd402SlotReturn } from '../types';
import { fetchAdData, fetchQueueInfo, generateCheckoutUrl, retryAsync } from '../utils';

export interface UseAd402SlotOptions {
  /** Unique identifier for the ad slot */
  slotId: string;
  /** Base URL of the Ad402 API */
  apiBaseUrl?: string;
  /** Website ID for checkout URL generation */
  websiteId?: string;
  /** Wallet address for checkout URL generation */
  walletAddress?: string;
  /** Slot size for checkout URL generation */
  size?: string;
  /** Base price for checkout URL generation */
  price?: string;
  /** Polling interval in ms (default: 30000, set to 0 to disable) */
  pollInterval?: number;
  /** Whether to fetch queue info alongside ad data (default: true) */
  fetchQueue?: boolean;
}

/**
 * React hook for managing a single Ad402 ad slot.
 * Handles data fetching, polling, error recovery, and purchase flow.
 */
export function useAd402Slot(options: UseAd402SlotOptions): UseAd402SlotReturn {
  const {
    slotId,
    apiBaseUrl = 'https://ad402.io',
    websiteId = '',
    walletAddress = '',
    size = 'banner',
    price = '0',
    pollInterval = 30_000,
    fetchQueue = true,
  } = options;

  const [adData, setAdData] = useState<AdData | null>(null);
  const [queueInfo, setQueueInfo] = useState<QueueInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Ad402Error | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  // ── Core fetch ────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async (signal?: AbortSignal): Promise<void> => {
    if (!mountedRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      const [ad, queue] = await Promise.all([
        retryAsync(() => fetchAdData(slotId, apiBaseUrl), {
          retries: 2,
          delay: 500,
          signal,
        }),
        fetchQueue
          ? retryAsync(() => fetchQueueInfo(slotId, apiBaseUrl), {
              retries: 2,
              delay: 500,
              signal,
            })
          : Promise.resolve(null),
      ]);

      if (!mountedRef.current) return;
      setAdData(ad);
      setQueueInfo(queue);
    } catch (err) {
      if (!mountedRef.current) return;

      // AbortError means the component unmounted or refresh was called — not a real error
      if (err instanceof Error && err.name === 'AbortError') return;

      const ad402Error: Ad402Error = {
        type: err instanceof TypeError ? 'NETWORK_ERROR' : 'API_ERROR',
        message: err instanceof Error ? err.message : 'Failed to fetch ad slot data',
        originalError: err,
      };
      setError(ad402Error);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [slotId, apiBaseUrl, fetchQueue]);

  // ── Refresh (public) ──────────────────────────────────────────────────────

  const refresh = useCallback(async (): Promise<void> => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // Clear existing poll timer so we don't double-fetch
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }

    await fetchAll(controller.signal);

    // Restart polling after a manual refresh
    if (pollInterval > 0 && mountedRef.current) {
      pollRef.current = setTimeout(() => refresh(), pollInterval);
    }
  }, [fetchAll, pollInterval]);

  // ── Purchase ──────────────────────────────────────────────────────────────

  const purchase = useCallback(async (bidAmount?: string): Promise<void> => {
    const checkoutUrl = generateCheckoutUrl(
      slotId,
      bidAmount ?? price,
      size,
      websiteId,
      walletAddress,
      apiBaseUrl,
    );

    if (typeof window !== 'undefined') {
      window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
    }

    // Refresh slot data after a short delay to pick up queue changes
    await new Promise<void>((resolve) => setTimeout(resolve, 2000));
    await refresh();
  }, [slotId, price, size, websiteId, walletAddress, apiBaseUrl, refresh]);

  // ── Initial fetch + polling ───────────────────────────────────────────────

  useEffect(() => {
    mountedRef.current = true;

    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      await fetchAll(controller.signal);

      if (pollInterval > 0 && mountedRef.current) {
        const schedulePoll = () => {
          pollRef.current = setTimeout(async () => {
            if (!mountedRef.current) return;
            await fetchAll(controller.signal);
            if (mountedRef.current && pollInterval > 0) schedulePoll();
          }, pollInterval);
        };
        schedulePoll();
      }
    };

    run();

    return () => {
      mountedRef.current = false;
      controller.abort();
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [slotId, apiBaseUrl, fetchQueue, pollInterval, fetchAll]);

  return { adData, queueInfo, isLoading, error, refresh, purchase };
}

export default useAd402Slot;

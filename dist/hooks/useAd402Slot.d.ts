import { UseAd402SlotReturn } from '../types';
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
export declare const useAd402Slot: (options: UseAd402SlotOptions) => UseAd402SlotReturn & {
    slotRef: React.RefObject<HTMLDivElement | null>;
};
//# sourceMappingURL=useAd402Slot.d.ts.map
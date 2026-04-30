import {
    createDefaultConfig,
    validateConfig,
    isValidUrl,
    isValidColor,
    formatPrice,
    formatTimeRemaining,
    generateCheckoutUrl,
    generateUploadUrl,
    generateSlotId,
    parseSlotConfigFromUrl,
    fetchAdData,
    fetchQueueInfo,
    createAdDataHook,
    trackAdEvent,
} from '../index';

const VALID_WALLET = '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6';

describe('createDefaultConfig', () => {
    it('should create config with required fields', () => {
        const config = createDefaultConfig('my-site', VALID_WALLET);
        expect(config.websiteId).toBe('my-site');
        expect(config.walletAddress).toBe(VALID_WALLET);
        expect(config.apiBaseUrl).toBe('https://ad402.io');
    });

    it('should apply overrides', () => {
        const config = createDefaultConfig('my-site', VALID_WALLET, { apiBaseUrl: 'https://custom.io' });
        expect(config.apiBaseUrl).toBe('https://custom.io');
    });

    it('should set default theme', () => {
        const config = createDefaultConfig('my-site', VALID_WALLET);
        expect(config.theme?.primaryColor).toBe('#000000');
        expect(config.theme?.backgroundColor).toBe('#ffffff');
    });

    it('should set recipientAddress to walletAddress', () => {
        const config = createDefaultConfig('my-site', VALID_WALLET);
        expect(config.payment?.recipientAddress).toBe(VALID_WALLET);
    });
});

describe('validateConfig', () => {
    it('should return no errors for valid config', () => {
        const errors = validateConfig({ websiteId: 'site', walletAddress: VALID_WALLET });
        expect(errors).toHaveLength(0);
    });

    it('should return error for missing websiteId', () => {
        const errors = validateConfig({ websiteId: '', walletAddress: VALID_WALLET });
        expect(errors.some(e => e.code === 'MISSING_WEBSITE_ID')).toBe(true);
    });

    it('should return error for missing walletAddress', () => {
        const errors = validateConfig({ websiteId: 'site', walletAddress: '' });
        expect(errors.some(e => e.code === 'MISSING_WALLET_ADDRESS')).toBe(true);
    });

    it('should return error for invalid walletAddress', () => {
        const errors = validateConfig({ websiteId: 'site', walletAddress: 'not-an-address' });
        expect(errors.some(e => e.code === 'INVALID_WALLET_ADDRESS')).toBe(true);
    });

    it('should return error for invalid apiBaseUrl', () => {
        const errors = validateConfig({ websiteId: 'site', walletAddress: VALID_WALLET, apiBaseUrl: 'not-a-url' });
        expect(errors.some(e => e.code === 'INVALID_API_URL')).toBe(true);
    });

    it('should return error for invalid primaryColor', () => {
        const errors = validateConfig({ websiteId: 'site', walletAddress: VALID_WALLET, theme: { primaryColor: 'red' } });
        expect(errors.some(e => e.code === 'INVALID_PRIMARY_COLOR')).toBe(true);
    });

    it('should accept valid hex colors', () => {
        const errors = validateConfig({ websiteId: 'site', walletAddress: VALID_WALLET, theme: { primaryColor: '#abc' } });
        expect(errors).toHaveLength(0);
    });
});

describe('isValidUrl', () => {
    it('should return true for valid URLs', () => {
        expect(isValidUrl('https://ad402.io')).toBe(true);
        expect(isValidUrl('http://localhost:3000')).toBe(true);
    });

    it('should return false for invalid URLs', () => {
        expect(isValidUrl('not-a-url')).toBe(false);
        expect(isValidUrl('')).toBe(false);
    });
});

describe('isValidColor', () => {
    it('should return true for valid hex colors', () => {
        expect(isValidColor('#000000')).toBe(true);
        expect(isValidColor('#fff')).toBe(true);
        expect(isValidColor('#ABC123')).toBe(true);
    });

    it('should return false for invalid colors', () => {
        expect(isValidColor('red')).toBe(false);
        expect(isValidColor('#gggggg')).toBe(false);
        expect(isValidColor('#12345')).toBe(false);
        expect(isValidColor('')).toBe(false);
    });
});

describe('formatPrice', () => {
    it('should format price with default USDC currency', () => {
        expect(formatPrice('0.25')).toBe('0.25 USDC');
    });

    it('should format price with custom currency', () => {
        expect(formatPrice('1.5', 'ETH')).toBe('1.50 ETH');
    });

    it('should return raw price for very small amounts', () => {
        expect(formatPrice('0.001')).toBe('0.001 USDC');
    });

    it('should return original string for non-numeric price', () => {
        expect(formatPrice('invalid')).toBe('invalid');
    });
});

describe('formatTimeRemaining', () => {
    it('should return "Expired" for past timestamps', () => {
        expect(formatTimeRemaining(Date.now() - 1000)).toBe('Expired');
    });

    it('should format minutes remaining', () => {
        const future = Date.now() + 5 * 60 * 1000; // 5 minutes
        expect(formatTimeRemaining(future)).toBe('5m');
    });

    it('should format hours and minutes remaining', () => {
        const future = Date.now() + 2 * 60 * 60 * 1000 + 30 * 60 * 1000; // 2h 30m
        expect(formatTimeRemaining(future)).toBe('2h 30m');
    });

    it('should format days and hours remaining', () => {
        const future = Date.now() + 2 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000; // 2d 3h
        expect(formatTimeRemaining(future)).toBe('2d 3h');
    });
});

describe('generateCheckoutUrl', () => {
    it('should generate a valid checkout URL', () => {
        const url = generateCheckoutUrl('slot-1', '0.25', 'banner', 'site-id', VALID_WALLET);
        expect(url).toContain('https://ad402.io/checkout');
        expect(url).toContain('slotId=slot-1');
        expect(url).toContain('price=0.25');
        expect(url).toContain('size=banner');
        expect(url).toContain('websiteId=site-id');
    });

    it('should use custom apiBaseUrl', () => {
        const url = generateCheckoutUrl('slot-1', '0.25', 'banner', 'site-id', VALID_WALLET, 'https://custom.io');
        expect(url).toContain('https://custom.io/checkout');
    });

    it('should include additional params', () => {
        const url = generateCheckoutUrl('slot-1', '0.25', 'banner', 'site-id', VALID_WALLET, 'https://ad402.io', { ref: 'test' });
        expect(url).toContain('ref=test');
    });
});

describe('generateUploadUrl', () => {
    it('should generate a valid upload URL', () => {
        const url = generateUploadUrl('slot-1', '0.25', 'banner', 'site-id', VALID_WALLET);
        expect(url).toContain('https://ad402.io/upload');
        expect(url).toContain('slotId=slot-1');
    });
});

describe('generateSlotId', () => {
    it('should generate a unique slot ID with default prefix', () => {
        const id = generateSlotId();
        expect(id).toMatch(/^slot-\d+-[a-z0-9]+$/);
    });

    it('should use custom prefix', () => {
        const id = generateSlotId('banner');
        expect(id).toMatch(/^banner-\d+-[a-z0-9]+$/);
    });

    it('should generate unique IDs', () => {
        const id1 = generateSlotId();
        const id2 = generateSlotId();
        expect(id1).not.toBe(id2);
    });
});

describe('parseSlotConfigFromUrl', () => {
    it('should return empty object on server side (no window)', () => {
        const originalWindow = global.window;
        // @ts-ignore
        delete global.window;
        const config = parseSlotConfigFromUrl();
        expect(config).toEqual({});
        global.window = originalWindow;
    });

    it('should parse websiteId from URL params', () => {
        // jsdom doesn't allow redefining window.location, so we test via URLSearchParams directly
        // by verifying the function reads from window.location.search
        const originalSearch = window.location.search;
        // Use history.pushState to change the URL in jsdom
        window.history.pushState({}, '', '?websiteId=my-site&apiBaseUrl=https://custom.io');
        const config = parseSlotConfigFromUrl();
        expect(config.websiteId).toBe('my-site');
        expect(config.apiBaseUrl).toBe('https://custom.io');
        // Restore
        window.history.pushState({}, '', originalSearch || '/');
    });
});

describe('fetchAdData', () => {
    beforeEach(() => {
        global.fetch = jest.fn();
    });

    it('should fetch and return ad data', async () => {
        const mockData = { hasAd: true, contentUrl: 'https://example.com/ad.jpg' };
        (global.fetch as jest.Mock).mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockData),
        });

        const result = await fetchAdData('slot-1');
        expect(result).toEqual(mockData);
        expect(global.fetch).toHaveBeenCalledWith('https://ad402.io/api/ads/slot-1');
    });

    it('should throw on non-ok response', async () => {
        (global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 404 });
        await expect(fetchAdData('slot-1')).rejects.toThrow('Failed to fetch ad data: 404');
    });

    it('should use custom apiBaseUrl', async () => {
        const mockData = { hasAd: false };
        (global.fetch as jest.Mock).mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockData),
        });

        await fetchAdData('slot-1', 'https://custom.io');
        expect(global.fetch).toHaveBeenCalledWith('https://custom.io/api/ads/slot-1');
    });
});

describe('fetchQueueInfo', () => {
    beforeEach(() => {
        global.fetch = jest.fn();
    });

    it('should fetch and return queue info', async () => {
        const mockData = { slotId: 'slot-1', position: 1, totalInQueue: 3, isAvailable: false };
        (global.fetch as jest.Mock).mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockData),
        });

        const result = await fetchQueueInfo('slot-1');
        expect(result).toEqual(mockData);
        expect(global.fetch).toHaveBeenCalledWith('https://ad402.io/api/queue-info/slot-1');
    });

    it('should throw on non-ok response', async () => {
        (global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 500 });
        await expect(fetchQueueInfo('slot-1')).rejects.toThrow('Failed to fetch queue info: 500');
    });
});

describe('createAdDataHook', () => {
    it('should return an object with fetchAdData and fetchQueueInfo', () => {
        const hook = createAdDataHook('slot-1');
        expect(typeof hook.fetchAdData).toBe('function');
        expect(typeof hook.fetchQueueInfo).toBe('function');
    });
});

describe('trackAdEvent', () => {
    beforeEach(() => {
        global.fetch = jest.fn().mockResolvedValue({});
    });

    it('should call analytics endpoint with correct data', () => {
        trackAdEvent('click', 'slot-1', 'site-id');
        expect(global.fetch).toHaveBeenCalledWith(
            'https://ad402.io/api/analytics',
            expect.objectContaining({
                method: 'POST',
                body: expect.stringContaining('"event":"click"'),
            })
        );
    });

    it('should include additional data in the request', () => {
        trackAdEvent('view', 'slot-1', 'site-id', { custom: 'value' });
        const callArgs = (global.fetch as jest.Mock).mock.calls[0];
        const body = JSON.parse(callArgs[1].body);
        expect(body.custom).toBe('value');
        expect(body.slotId).toBe('slot-1');
        expect(body.websiteId).toBe('site-id');
    });
});

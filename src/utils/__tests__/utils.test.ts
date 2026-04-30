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
} from '../index';

const validConfig = {
    websiteId: 'test-site',
    walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
};

describe('createDefaultConfig', () => {
    it('creates config with required fields', () => {
        const config = createDefaultConfig('my-site', '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
        expect(config.websiteId).toBe('my-site');
        expect(config.walletAddress).toBe('0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
        expect(config.apiBaseUrl).toBe('https://ad402.io');
    });

    it('applies overrides', () => {
        const config = createDefaultConfig('my-site', '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6', {
            apiBaseUrl: 'https://custom.io',
        });
        expect(config.apiBaseUrl).toBe('https://custom.io');
    });

    it('sets default theme', () => {
        const config = createDefaultConfig('my-site', '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
        expect(config.theme?.primaryColor).toBe('#000000');
        expect(config.theme?.backgroundColor).toBe('#ffffff');
    });
});

describe('validateConfig', () => {
    it('returns no errors for valid config', () => {
        const errors = validateConfig(validConfig);
        expect(errors).toHaveLength(0);
    });

    it('returns error when websiteId is missing', () => {
        const errors = validateConfig({ ...validConfig, websiteId: '' });
        expect(errors.some(e => e.code === 'MISSING_WEBSITE_ID')).toBe(true);
    });

    it('returns error when walletAddress is missing', () => {
        const errors = validateConfig({ ...validConfig, walletAddress: '' });
        expect(errors.some(e => e.code === 'MISSING_WALLET_ADDRESS')).toBe(true);
    });

    it('returns error for invalid wallet address', () => {
        const errors = validateConfig({ ...validConfig, walletAddress: 'not-valid' });
        expect(errors.some(e => e.code === 'INVALID_WALLET_ADDRESS')).toBe(true);
    });

    it('returns error for invalid apiBaseUrl', () => {
        const errors = validateConfig({ ...validConfig, apiBaseUrl: 'not-a-url' });
        expect(errors.some(e => e.code === 'INVALID_API_URL')).toBe(true);
    });

    it('returns error for invalid primaryColor', () => {
        const errors = validateConfig({ ...validConfig, theme: { primaryColor: 'red' } });
        expect(errors.some(e => e.code === 'INVALID_PRIMARY_COLOR')).toBe(true);
    });
});

describe('isValidUrl', () => {
    it('returns true for valid URLs', () => {
        expect(isValidUrl('https://ad402.io')).toBe(true);
        expect(isValidUrl('http://localhost:3000')).toBe(true);
    });

    it('returns false for invalid URLs', () => {
        expect(isValidUrl('not-a-url')).toBe(false);
        expect(isValidUrl('')).toBe(false);
    });
});

describe('isValidColor', () => {
    it('returns true for valid hex colors', () => {
        expect(isValidColor('#000000')).toBe(true);
        expect(isValidColor('#fff')).toBe(true);
        expect(isValidColor('#ABC123')).toBe(true);
    });

    it('returns false for invalid colors', () => {
        expect(isValidColor('red')).toBe(false);
        expect(isValidColor('#gggggg')).toBe(false);
        expect(isValidColor('')).toBe(false);
    });
});

describe('formatPrice', () => {
    it('formats price with default currency', () => {
        expect(formatPrice('0.25')).toBe('0.25 USDC');
    });

    it('formats price with custom currency', () => {
        expect(formatPrice('1.5', 'ETH')).toBe('1.50 ETH');
    });

    it('returns raw price for very small amounts', () => {
        expect(formatPrice('0.001')).toBe('0.001 USDC');
    });

    it('returns original string for non-numeric input', () => {
        expect(formatPrice('abc')).toBe('abc');
    });
});

describe('formatTimeRemaining', () => {
    it('returns Expired for past timestamps', () => {
        expect(formatTimeRemaining(Date.now() - 1000)).toBe('Expired');
    });

    it('formats minutes', () => {
        const result = formatTimeRemaining(Date.now() + 5 * 60 * 1000);
        expect(result).toBe('5m');
    });

    it('formats hours and minutes', () => {
        const result = formatTimeRemaining(Date.now() + 2 * 60 * 60 * 1000 + 30 * 60 * 1000);
        expect(result).toBe('2h 30m');
    });

    it('formats days and hours', () => {
        const result = formatTimeRemaining(Date.now() + 2 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000);
        expect(result).toBe('2d 3h');
    });
});

describe('generateCheckoutUrl', () => {
    it('generates a valid checkout URL', () => {
        const url = generateCheckoutUrl('slot-1', '0.25', 'banner', 'my-site', '0xABC');
        expect(url).toContain('https://ad402.io/checkout');
        expect(url).toContain('slotId=slot-1');
        expect(url).toContain('price=0.25');
        expect(url).toContain('size=banner');
    });

    it('uses custom apiBaseUrl', () => {
        const url = generateCheckoutUrl('slot-1', '0.25', 'banner', 'my-site', '0xABC', 'https://custom.io');
        expect(url).toContain('https://custom.io/checkout');
    });
});

describe('generateUploadUrl', () => {
    it('generates a valid upload URL', () => {
        const url = generateUploadUrl('slot-1', '0.25', 'banner', 'my-site', '0xABC');
        expect(url).toContain('https://ad402.io/upload');
        expect(url).toContain('slotId=slot-1');
    });
});

describe('generateSlotId', () => {
    it('generates a unique slot ID with default prefix', () => {
        const id = generateSlotId();
        expect(id).toMatch(/^slot-\d+-[a-z0-9]+$/);
    });

    it('generates a slot ID with custom prefix', () => {
        const id = generateSlotId('header');
        expect(id).toMatch(/^header-\d+-[a-z0-9]+$/);
    });

    it('generates unique IDs', () => {
        const id1 = generateSlotId();
        const id2 = generateSlotId();
        expect(id1).not.toBe(id2);
    });
});

describe('parseSlotConfigFromUrl', () => {
    it('returns empty object on server side (no window)', () => {
        const originalWindow = global.window;
        // @ts-ignore
        delete global.window;
        const config = parseSlotConfigFromUrl();
        expect(config).toEqual({});
        global.window = originalWindow;
    });

    it('parses websiteId from URL params', () => {
        // jsdom sets window.location.search from the URL; use history.pushState to change it
        window.history.pushState({}, '', '?websiteId=my-site&apiBaseUrl=https://custom.io');
        const config = parseSlotConfigFromUrl();
        expect(config.websiteId).toBe('my-site');
        expect(config.apiBaseUrl).toBe('https://custom.io');
        // Restore
        window.history.pushState({}, '', '/');
    });
});

describe('fetchAdData', () => {
    beforeEach(() => {
        global.fetch = jest.fn();
    });

    it('fetches and returns ad data', async () => {
        const mockData = { hasAd: true, contentUrl: 'https://example.com/ad.png' };
        (global.fetch as jest.Mock).mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockData),
        });

        const result = await fetchAdData('slot-1');
        expect(result).toEqual(mockData);
        expect(global.fetch).toHaveBeenCalledWith('https://ad402.io/api/ads/slot-1');
    });

    it('throws on non-ok response', async () => {
        (global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 404 });
        await expect(fetchAdData('slot-1')).rejects.toThrow('Failed to fetch ad data: 404');
    });
});

describe('fetchQueueInfo', () => {
    beforeEach(() => {
        global.fetch = jest.fn();
    });

    it('fetches and returns queue info', async () => {
        const mockData = { slotId: 'slot-1', position: 1, totalInQueue: 3, isAvailable: false };
        (global.fetch as jest.Mock).mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(mockData),
        });

        const result = await fetchQueueInfo('slot-1');
        expect(result).toEqual(mockData);
        expect(global.fetch).toHaveBeenCalledWith('https://ad402.io/api/queue-info/slot-1');
    });

    it('throws on non-ok response', async () => {
        (global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 500 });
        await expect(fetchQueueInfo('slot-1')).rejects.toThrow('Failed to fetch queue info: 500');
    });
});

describe('createAdDataHook', () => {
    it('returns fetch functions bound to slotId', () => {
        const hook = createAdDataHook('slot-1');
        expect(typeof hook.fetchAdData).toBe('function');
        expect(typeof hook.fetchQueueInfo).toBe('function');
    });
});

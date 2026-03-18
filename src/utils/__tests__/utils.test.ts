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
  createAdDataHook,
  fetchAdData,
  fetchQueueInfo,
  trackAdEvent,
} from '../index';

// ─────────────────────────────────────────────
// createDefaultConfig
// ─────────────────────────────────────────────
describe('createDefaultConfig', () => {
  const websiteId = 'site-123';
  const walletAddress = '0xAbCdEf0123456789AbCdEf0123456789AbCdEf01';

  it('returns a config with expected defaults', () => {
    const config = createDefaultConfig(websiteId, walletAddress);
    expect(config.websiteId).toBe(websiteId);
    expect(config.walletAddress).toBe(walletAddress);
    expect(config.apiBaseUrl).toBe('https://ad402.io');
    expect(config.theme?.primaryColor).toBe('#000000');
    expect(config.payment?.networks).toContain('polygon');
    expect(config.payment?.recipientAddress).toBe(walletAddress);
  });

  it('applies overrides correctly', () => {
    const config = createDefaultConfig(websiteId, walletAddress, {
      apiBaseUrl: 'https://custom.api',
    });
    expect(config.apiBaseUrl).toBe('https://custom.api');
    // Defaults still present
    expect(config.theme?.primaryColor).toBe('#000000');
  });

  it('deep-merges theme override', () => {
    const config = createDefaultConfig(websiteId, walletAddress, {
      theme: { primaryColor: '#ff0000', backgroundColor: '#ffffff', textColor: '#000000', borderColor: '#ccc', fontFamily: 'sans-serif', borderRadius: 4 },
    });
    expect(config.theme?.primaryColor).toBe('#ff0000');
  });
});

// ─────────────────────────────────────────────
// validateConfig
// ─────────────────────────────────────────────
describe('validateConfig', () => {
  const validWallet = '0xAbCdEf0123456789AbCdEf0123456789AbCdEf01';

  it('returns no errors for a valid config', () => {
    const config = createDefaultConfig('site-1', validWallet);
    expect(validateConfig(config)).toHaveLength(0);
  });

  it('reports missing websiteId', () => {
    const config = createDefaultConfig('site-1', validWallet);
    (config as any).websiteId = '';
    const errors = validateConfig(config);
    expect(errors.some(e => e.code === 'MISSING_WEBSITE_ID')).toBe(true);
  });

  it('reports missing walletAddress', () => {
    const config = createDefaultConfig('site-1', validWallet);
    (config as any).walletAddress = '';
    const errors = validateConfig(config);
    expect(errors.some(e => e.code === 'MISSING_WALLET_ADDRESS')).toBe(true);
  });

  it('reports invalid walletAddress', () => {
    const config = createDefaultConfig('site-1', validWallet);
    config.walletAddress = 'not-a-wallet';
    const errors = validateConfig(config);
    expect(errors.some(e => e.code === 'INVALID_WALLET_ADDRESS')).toBe(true);
  });

  it('reports invalid apiBaseUrl', () => {
    const config = createDefaultConfig('site-1', validWallet);
    config.apiBaseUrl = 'not-a-url';
    const errors = validateConfig(config);
    expect(errors.some(e => e.code === 'INVALID_API_URL')).toBe(true);
  });

  it('reports invalid primaryColor', () => {
    const config = createDefaultConfig('site-1', validWallet);
    config.theme!.primaryColor = 'red';
    const errors = validateConfig(config);
    expect(errors.some(e => e.code === 'INVALID_PRIMARY_COLOR')).toBe(true);
  });

  it('accumulates multiple errors', () => {
    const config = createDefaultConfig('site-1', validWallet);
    (config as any).websiteId = '';
    (config as any).walletAddress = '';
    expect(validateConfig(config).length).toBeGreaterThanOrEqual(2);
  });
});

// ─────────────────────────────────────────────
// isValidUrl
// ─────────────────────────────────────────────
describe('isValidUrl', () => {
  it('accepts valid https URL', () => expect(isValidUrl('https://example.com')).toBe(true));
  it('accepts valid http URL', () => expect(isValidUrl('http://localhost:3000')).toBe(true));
  it('accepts URL with path and params', () => expect(isValidUrl('https://ad402.io/api?foo=bar')).toBe(true));
  it('rejects plain string', () => expect(isValidUrl('not-a-url')).toBe(false));
  it('rejects empty string', () => expect(isValidUrl('')).toBe(false));
  it('rejects string with spaces', () => expect(isValidUrl('https://exa mple.com')).toBe(false));
});

// ─────────────────────────────────────────────
// isValidColor
// ─────────────────────────────────────────────
describe('isValidColor', () => {
  it('accepts 6-digit hex with #', () => expect(isValidColor('#ffffff')).toBe(true));
  it('accepts 3-digit hex with #', () => expect(isValidColor('#fff')).toBe(true));
  it('accepts uppercase hex', () => expect(isValidColor('#AABBCC')).toBe(true));
  it('rejects named color', () => expect(isValidColor('red')).toBe(false));
  it('rejects hex without #', () => expect(isValidColor('ffffff')).toBe(false));
  it('rejects empty string', () => expect(isValidColor('')).toBe(false));
  it('rejects wrong length hex', () => expect(isValidColor('#ffff')).toBe(false));
});

// ─────────────────────────────────────────────
// formatPrice
// ─────────────────────────────────────────────
describe('formatPrice', () => {
  it('formats normal price with default currency', () => expect(formatPrice('1.5')).toBe('1.50 USDC'));
  it('uses custom currency', () => expect(formatPrice('10', 'ETH')).toBe('10.00 ETH'));
  it('returns raw price for sub-cent value', () => expect(formatPrice('0.001')).toBe('0.001 USDC'));
  it('returns raw string for non-numeric input', () => expect(formatPrice('abc')).toBe('abc'));
  it('formats zero as sub-cent value (returns raw)', () => expect(formatPrice('0')).toBe('0 USDC'));
});

// ─────────────────────────────────────────────
// formatTimeRemaining
// ─────────────────────────────────────────────
describe('formatTimeRemaining', () => {
  it('returns "Expired" for past timestamp', () => {
    expect(formatTimeRemaining(Date.now() - 1000)).toBe('Expired');
  });

  it('shows minutes for short duration', () => {
    const result = formatTimeRemaining(Date.now() + 5 * 60 * 1000);
    expect(result).toMatch(/^\d+m$/);
  });

  it('shows hours and minutes for medium duration', () => {
    const result = formatTimeRemaining(Date.now() + 2 * 60 * 60 * 1000 + 30 * 60 * 1000);
    expect(result).toMatch(/^\d+h \d+m$/);
  });

  it('shows days and hours for long duration', () => {
    const result = formatTimeRemaining(Date.now() + 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000);
    expect(result).toMatch(/^\d+d \d+h$/);
  });
});

// ─────────────────────────────────────────────
// generateCheckoutUrl
// ─────────────────────────────────────────────
describe('generateCheckoutUrl', () => {
  const params = {
    slotId: 'slot-1',
    price: '1.00',
    size: '300x250',
    websiteId: 'site-1',
    walletAddress: '0xAbCdEf0123456789AbCdEf0123456789AbCdEf01',
  };

  it('generates a URL starting with apiBaseUrl/checkout', () => {
    const url = generateCheckoutUrl(params.slotId, params.price, params.size, params.websiteId, params.walletAddress);
    expect(url.startsWith('https://ad402.io/checkout?')).toBe(true);
  });

  it('includes all required query params', () => {
    const url = generateCheckoutUrl(params.slotId, params.price, params.size, params.websiteId, params.walletAddress);
    expect(url).toContain('slotId=slot-1');
    expect(url).toContain('price=1.00');
    expect(url).toContain('size=300x250');
    expect(url).toContain('websiteId=site-1');
  });

  it('uses custom apiBaseUrl', () => {
    const url = generateCheckoutUrl(params.slotId, params.price, params.size, params.websiteId, params.walletAddress, 'https://staging.ad402.io');
    expect(url.startsWith('https://staging.ad402.io/checkout?')).toBe(true);
  });

  it('includes additional params', () => {
    const url = generateCheckoutUrl(params.slotId, params.price, params.size, params.websiteId, params.walletAddress, undefined, { ref: 'test' });
    expect(url).toContain('ref=test');
  });
});

// ─────────────────────────────────────────────
// generateUploadUrl
// ─────────────────────────────────────────────
describe('generateUploadUrl', () => {
  it('generates a URL with /upload path', () => {
    const url = generateUploadUrl('slot-2', '2.00', '728x90', 'site-2', '0xAbCdEf0123456789AbCdEf0123456789AbCdEf01');
    expect(url).toContain('/upload?');
  });

  it('includes slotId in URL', () => {
    const url = generateUploadUrl('slot-2', '2.00', '728x90', 'site-2', '0xAbCdEf0123456789AbCdEf0123456789AbCdEf01');
    expect(url).toContain('slotId=slot-2');
  });
});

// ─────────────────────────────────────────────
// generateSlotId
// ─────────────────────────────────────────────
describe('generateSlotId', () => {
  it('generates unique IDs each call', () => {
    const id1 = generateSlotId();
    const id2 = generateSlotId();
    expect(id1).not.toBe(id2);
  });

  it('uses default prefix "slot"', () => {
    expect(generateSlotId()).toMatch(/^slot-/);
  });

  it('respects custom prefix', () => {
    expect(generateSlotId('ad')).toMatch(/^ad-/);
  });

  it('contains timestamp and random part', () => {
    const id = generateSlotId();
    const parts = id.split('-');
    expect(parts.length).toBe(3);
    expect(Number(parts[1])).toBeGreaterThan(0);
  });
});

// ─────────────────────────────────────────────
// parseSlotConfigFromUrl
// ─────────────────────────────────────────────
describe('parseSlotConfigFromUrl', () => {
  it('returns empty object in non-browser environment', () => {
    // jsdom provides window, so we simulate SSR:
    const originalWindow = global.window;
    // @ts-ignore
    delete global.window;
    expect(parseSlotConfigFromUrl()).toEqual({});
    global.window = originalWindow;
  });

  it.skip('parses websiteId from search params (jsdom limitation)', () => {
    // window.location cannot be mocked in jsdom without custom setup
    // This is tested via integration/e2e tests
  });

  it.skip('parses apiBaseUrl from search params (jsdom limitation)', () => {
    // window.location cannot be mocked in jsdom without custom setup
  });
});

// ─────────────────────────────────────────────
// createAdDataHook
// ─────────────────────────────────────────────
describe('createAdDataHook', () => {
  it('returns object with fetchAdData and fetchQueueInfo', () => {
    const hook = createAdDataHook('slot-abc');
    expect(typeof hook.fetchAdData).toBe('function');
    expect(typeof hook.fetchQueueInfo).toBe('function');
  });
});

// ─────────────────────────────────────────────
// fetchAdData
// ─────────────────────────────────────────────
describe('fetchAdData', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('fetches ad data from correct endpoint', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'ad-1', content: 'Test Ad' }),
    });
    const data = await fetchAdData('slot-1');
    expect(global.fetch).toHaveBeenCalledWith('https://ad402.io/api/ads/slot-1');
    expect(data).toEqual({ id: 'ad-1', content: 'Test Ad' });
  });

  it('throws on non-ok response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 });
    await expect(fetchAdData('slot-1')).rejects.toThrow('Failed to fetch ad data: 404');
  });

  it('uses custom apiBaseUrl', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });
    await fetchAdData('slot-2', 'https://staging.ad402.io');
    expect(global.fetch).toHaveBeenCalledWith('https://staging.ad402.io/api/ads/slot-2');
  });
});

// ─────────────────────────────────────────────
// fetchQueueInfo
// ─────────────────────────────────────────────
describe('fetchQueueInfo', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('fetches queue info from correct endpoint', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ position: 2, total: 10 }),
    });
    const info = await fetchQueueInfo('slot-1');
    expect(global.fetch).toHaveBeenCalledWith('https://ad402.io/api/queue-info/slot-1');
    expect(info).toEqual({ position: 2, total: 10 });
  });

  it('throws on non-ok response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(fetchQueueInfo('slot-1')).rejects.toThrow('Failed to fetch queue info: 500');
  });
});

// ─────────────────────────────────────────────
// trackAdEvent
// ─────────────────────────────────────────────
describe('trackAdEvent', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
  });

  it('sends POST request to analytics endpoint', () => {
    trackAdEvent('view', 'slot-1', 'site-1');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://ad402.io/api/analytics',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('includes event type, slotId and websiteId in body', () => {
    trackAdEvent('click', 'slot-2', 'site-2');
    const call = (global.fetch as jest.Mock).mock.calls[0];
    const body = JSON.parse(call[1].body);
    expect(body.event).toBe('click');
    expect(body.slotId).toBe('slot-2');
    expect(body.websiteId).toBe('site-2');
  });

  it('merges additionalData into body', () => {
    trackAdEvent('error', 'slot-3', 'site-3', { errorCode: 'TIMEOUT' });
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body.errorCode).toBe('TIMEOUT');
  });

  it('does nothing when window is undefined (SSR)', () => {
    const originalWindow = global.window;
    // @ts-ignore
    delete global.window;
    expect(() => trackAdEvent('view', 'slot-1', 'site-1')).not.toThrow();
    global.window = originalWindow;
  });
});

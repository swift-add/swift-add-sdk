import {
  createDefaultConfig,
  validateConfig,
  isValidUrl,
  isValidColor,
  isValidWalletAddress,
  formatPrice,
  formatTimeRemaining,
  generateCheckoutUrl,
  generateUploadUrl,
  generateSlotId,
  parseSlotConfigFromUrl,
  trackAdEvent,
  retryAsync
} from '../index';
import { Ad402Config } from '../../types';

// Mock fetch for testing
global.fetch = jest.fn();

describe('Utility Functions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock window object
    Object.defineProperty(window, 'location', {
      value: {
        search: '?websiteId=test-site&apiBaseUrl=https://test.api',
        href: 'https://example.com/page?websiteId=test-site&apiBaseUrl=https://test.api'
      },
      writable: true
    });

    Object.defineProperty(window, 'navigator', {
      value: {
        userAgent: 'test-user-agent'
      },
      writable: true
    });
  });

  describe('createDefaultConfig', () => {
    it('should create a default configuration with required fields', () => {
      const config = createDefaultConfig('test-site', '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
      
      expect(config.websiteId).toBe('test-site');
      expect(config.walletAddress).toBe('0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
      expect(config.apiBaseUrl).toBe('https://ad402.io');
      expect(config.theme).toBeDefined();
      expect(config.payment).toBeDefined();
    });

    it('should merge overrides with default configuration', () => {
      const overrides = {
        apiBaseUrl: 'https://custom.api',
        theme: {
          primaryColor: '#ff0000',
          backgroundColor: '#00ff00'
        }
      };

      const config = createDefaultConfig('test-site', '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6', overrides);
      
      expect(config.apiBaseUrl).toBe('https://custom.api');
      expect(config.theme?.primaryColor).toBe('#ff0000');
      expect(config.theme?.backgroundColor).toBe('#00ff00');
      expect(config.theme?.textColor).toBe('#000000'); // Should keep default
    });
  });

  describe('validateConfig', () => {
    it('should return no errors for valid configuration', () => {
      const config: Ad402Config = {
        websiteId: 'test-site',
        walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        apiBaseUrl: 'https://valid.api',
        theme: {
          primaryColor: '#000000'
        }
      };

      const errors = validateConfig(config);
      expect(errors).toHaveLength(0);
    });

    it('should return error for missing websiteId', () => {
      const config = {
        walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6'
      } as Ad402Config;

      const errors = validateConfig(config);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('MISSING_WEBSITE_ID');
      expect(errors[0].message).toBe('websiteId is required');
    });

    it('should return error for missing walletAddress', () => {
      const config = {
        websiteId: 'test-site'
      } as Ad402Config;

      const errors = validateConfig(config);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('MISSING_WALLET_ADDRESS');
      expect(errors[0].message).toBe('walletAddress is required');
    });

    it('should return error for invalid wallet address', () => {
      const config = {
        websiteId: 'test-site',
        walletAddress: 'invalid-address'
      } as Ad402Config;

      const errors = validateConfig(config);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('INVALID_WALLET_ADDRESS');
      expect(errors[0].message).toBe('walletAddress must be a valid Ethereum address (0x...)');
    });

    it('should return error for invalid API URL', () => {
      const config = {
        websiteId: 'test-site',
        walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        apiBaseUrl: 'invalid-url'
      } as Ad402Config;

      const errors = validateConfig(config);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('INVALID_API_URL');
      expect(errors[0].message).toBe('apiBaseUrl must be a valid URL');
    });

    it('should return error for invalid primary color', () => {
      const config = {
        websiteId: 'test-site',
        walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        theme: {
          primaryColor: 'invalid-color'
        }
      } as Ad402Config;

      const errors = validateConfig(config);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('INVALID_PRIMARY_COLOR');
      expect(errors[0].message).toBe('primaryColor must be a valid hex color');
    });

    it('should return multiple errors for multiple validation failures', () => {
      const config = {
        websiteId: '',
        walletAddress: 'invalid',
        apiBaseUrl: 'invalid-url',
        theme: {
          primaryColor: 'invalid-color'
        }
      } as Ad402Config;

      const errors = validateConfig(config);
      expect(errors).toHaveLength(4);
    });
  });

  describe('isValidUrl', () => {
    it('should return true for valid URLs', () => {
      expect(isValidUrl('https://example.com')).toBe(true);
      expect(isValidUrl('http://localhost:3000')).toBe(true);
      expect(isValidUrl('https://api.example.com/v1/ads')).toBe(true);
    });

    it('should return false for invalid URLs', () => {
      expect(isValidUrl('invalid-url')).toBe(false);
      expect(isValidUrl('ftp://example.com')).toBe(true); // Valid URL protocol
      expect(isValidUrl('')).toBe(false);
      expect(isValidUrl('not-a-url')).toBe(false);
    });
  });

  describe('isValidColor', () => {
    it('should return true for valid hex colors', () => {
      expect(isValidColor('#000000')).toBe(true);
      expect(isValidColor('#ffffff')).toBe(true);
      expect(isValidColor('#123ABC')).toBe(true);
      expect(isValidColor('#abc')).toBe(true);
      expect(isValidColor('#123')).toBe(true);
    });

    it('should return false for invalid colors', () => {
      expect(isValidColor('000000')).toBe(false); // Missing #
      expect(isValidColor('#00000')).toBe(false); // Too short
      expect(isValidColor('#0000000')).toBe(false); // Too long
      expect(isValidColor('#GGGGGG')).toBe(false); // Invalid hex
      expect(isValidColor('red')).toBe(false); // Named color
      expect(isValidColor('')).toBe(false);
    });
  });

  describe('isValidWalletAddress', () => {
    it('should return true for valid Ethereum addresses', () => {
      expect(isValidWalletAddress('0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6')).toBe(true);
      expect(isValidWalletAddress('0x0000000000000000000000000000000000000000')).toBe(true);
      expect(isValidWalletAddress('0x1234567890123456789012345678901234567890')).toBe(true);
    });

    it('should return false for invalid addresses', () => {
      expect(isValidWalletAddress('0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b')).toBe(false); // Too short
      expect(isValidWalletAddress('742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6')).toBe(false); // Missing 0x
      expect(isValidWalletAddress('0xG42d35Cc6634C0532925a3b8D4C9db96C4b4d8b6')).toBe(false); // Invalid hex
      expect(isValidWalletAddress('')).toBe(false);
    });
  });

  describe('formatPrice', () => {
    it('should format price with default currency', () => {
      expect(formatPrice('10.00')).toBe('10.00 USDC');
      expect(formatPrice('0.50')).toBe('0.50 USDC');
      expect(formatPrice('100')).toBe('100.00 USDC');
    });

    it('should format price with custom currency', () => {
      expect(formatPrice('10.00', 'ETH')).toBe('10.00 ETH');
      expect(formatPrice('0.50', 'BTC')).toBe('0.50 BTC');
    });

    it('should handle small prices', () => {
      expect(formatPrice('0.001')).toBe('0.001 USDC');
      expect(formatPrice('0.005')).toBe('0.005 USDC');
    });

    it('should handle invalid prices', () => {
      expect(formatPrice('invalid')).toBe('invalid USDC');
      expect(formatPrice('')).toBe(' USDC');
    });
  });

  describe('formatTimeRemaining', () => {
    beforeEach(() => {
      // Mock Date.now() for consistent testing
      const mockDate = new Date('2024-01-01T12:00:00Z');
      jest.spyOn(Date, 'now').mockReturnValue(mockDate.getTime());
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should format time remaining in days and hours', () => {
      const expiresAt = Date.now() + (2 * 24 * 60 * 60 * 1000) + (5 * 60 * 60 * 1000); // 2 days 5 hours
      expect(formatTimeRemaining(expiresAt)).toBe('2d 5h');
    });

    it('should format time remaining in hours and minutes', () => {
      const expiresAt = Date.now() + (5 * 60 * 60 * 1000) + (30 * 60 * 1000); // 5 hours 30 minutes
      expect(formatTimeRemaining(expiresAt)).toBe('5h 30m');
    });

    it('should format time remaining in minutes only', () => {
      const expiresAt = Date.now() + (45 * 60 * 1000); // 45 minutes
      expect(formatTimeRemaining(expiresAt)).toBe('45m');
    });

    it('should return "Expired" for past timestamps', () => {
      const expiresAt = Date.now() - (60 * 1000); // 1 minute ago
      expect(formatTimeRemaining(expiresAt)).toBe('Expired');
    });

    it('should return "Expired" for current timestamp', () => {
      const expiresAt = Date.now();
      expect(formatTimeRemaining(expiresAt)).toBe('Expired');
    });
  });

  describe('generateCheckoutUrl', () => {
    it('should generate checkout URL with required parameters', () => {
      const url = generateCheckoutUrl(
        'slot-1',
        '10.00',
        'banner',
        'test-site',
        '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6'
      );

      expect(url).toBe('https://ad402.io/checkout?slotId=slot-1&price=10.00&size=banner&websiteId=test-site&walletAddress=0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
    });

    it('should generate checkout URL with custom API base URL', () => {
      const url = generateCheckoutUrl(
        'slot-1',
        '10.00',
        'banner',
        'test-site',
        '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        'https://custom.api'
      );

      expect(url).toBe('https://custom.api/checkout?slotId=slot-1&price=10.00&size=banner&websiteId=test-site&walletAddress=0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
    });

    it('should include additional parameters', () => {
      const url = generateCheckoutUrl(
        'slot-1',
        '10.00',
        'banner',
        'test-site',
        '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        'https://ad402.io',
        { category: 'tech', duration: '7d' }
      );

      expect(url).toContain('category=tech');
      expect(url).toContain('duration=7d');
    });
  });

  describe('generateUploadUrl', () => {
    it('should generate upload URL with required parameters', () => {
      const url = generateUploadUrl(
        'slot-1',
        '10.00',
        'banner',
        'test-site',
        '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6'
      );

      expect(url).toBe('https://ad402.io/upload?slotId=slot-1&price=10.00&size=banner&websiteId=test-site&walletAddress=0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
    });

    it('should generate upload URL with custom API base URL', () => {
      const url = generateUploadUrl(
        'slot-1',
        '10.00',
        'banner',
        'test-site',
        '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        'https://custom.api'
      );

      expect(url).toBe('https://custom.api/upload?slotId=slot-1&price=10.00&size=banner&websiteId=test-site&walletAddress=0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
    });
  });

  describe('generateSlotId', () => {
    it('should generate unique slot IDs', () => {
      const id1 = generateSlotId();
      const id2 = generateSlotId();
      
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^slot-\d+-[a-z0-9]{6}$/);
      expect(id2).toMatch(/^slot-\d+-[a-z0-9]{6}$/);
    });

    it('should use custom prefix', () => {
      const id = generateSlotId('custom');
      expect(id).toMatch(/^custom-\d+-[a-z0-9]{6}$/);
    });
  });

  describe('parseSlotConfigFromUrl', () => {
    it('should parse configuration from URL parameters', () => {
      const config = parseSlotConfigFromUrl();
      
      expect(config.websiteId).toBe('test-site');
      expect(config.apiBaseUrl).toBe('https://test.api');
    });

    it('should return empty object when window is undefined', () => {
      const originalWindow = global.window;
      delete (global as any).window;
      
      const config = parseSlotConfigFromUrl();
      expect(config).toEqual({});
      
      global.window = originalWindow;
    });

    it('should return empty object when no parameters are present', () => {
      Object.defineProperty(window, 'location', {
        value: { search: '' },
        writable: true
      });
      
      const config = parseSlotConfigFromUrl();
      expect(config).toEqual({});
    });
  });

  describe('trackAdEvent', () => {
    beforeEach(() => {
      (global.fetch as jest.Mock).mockClear();
    });

    it('should send view event to analytics endpoint', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({ ok: true });

      trackAdEvent('view', 'slot-1', 'test-site', { customData: 'test' });

      expect(global.fetch).toHaveBeenCalledWith(
        'https://ad402.io/api/analytics',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('"event":"view"')
        })
      );
    });

    it('should send click event to analytics endpoint', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({ ok: true });

      trackAdEvent('click', 'slot-1', 'test-site');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://ad402.io/api/analytics',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"event":"click"')
        })
      );
    });

    it('should handle fetch errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      trackAdEvent('error', 'slot-1', 'test-site');

      // Wait for async operation
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(consoleSpy).toHaveBeenCalledWith('Failed to track ad event:', expect.any(Error));
      consoleSpy.mockRestore();
    });

    it('should not send event when window is undefined', () => {
      const originalWindow = global.window;
      delete (global as any).window;
      
      trackAdEvent('view', 'slot-1', 'test-site');
      
      expect(global.fetch).not.toHaveBeenCalled();
      
      global.window = originalWindow;
    });
  });

  describe('retryAsync', () => {
    it('should resolve immediately on first successful attempt', async () => {
      const mockFn = jest.fn().mockResolvedValue('success');
      
      const result = await retryAsync(mockFn);
      
      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and eventually succeed', async () => {
      const mockFn = jest.fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockRejectedValueOnce(new Error('Second failure'))
        .mockResolvedValue('success');
      
      const result = await retryAsync(mockFn, { retries: 3, delay: 10 });
      
      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    it('should fail after exhausting retries', async () => {
      const mockFn = jest.fn().mockRejectedValue(new Error('Always fails'));
      
      await expect(retryAsync(mockFn, { retries: 2, delay: 10 }))
        .rejects.toThrow('Always fails');
      
      expect(mockFn).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
    });

    it('should not retry on 4xx client errors', async () => {
      const error = new Error('Client error');
      (error as any).status = 404;
      const mockFn = jest.fn().mockRejectedValue(error);
      
      await expect(retryAsync(mockFn, { retries: 3, delay: 10 }))
        .rejects.toThrow('Client error');
      
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('should retry on 5xx server errors', async () => {
      const error = new Error('Server error');
      (error as any).status = 500;
      const mockFn = jest.fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValue('success');
      
      const result = await retryAsync(mockFn, { retries: 3, delay: 10 });
      
      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    it('should respect abort signal', async () => {
      const mockFn = jest.fn().mockRejectedValue(new Error('Network error'));
      const abortController = new AbortController();
      
      // Abort after 20ms
      setTimeout(() => abortController.abort(), 20);
      
      await expect(retryAsync(mockFn, { 
        retries: 5, 
        delay: 50, 
        signal: abortController.signal 
      })).rejects.toThrow('Aborted');
    });

    it('should use exponential backoff', async () => {
      const mockFn = jest.fn()
        .mockRejectedValueOnce(new Error('First failure'))
        .mockRejectedValueOnce(new Error('Second failure'))
        .mockResolvedValue('success');
      
      const startTime = Date.now();
      await retryAsync(mockFn, { retries: 3, delay: 10, factor: 2 });
      const endTime = Date.now();
      
      // Should have waited: 10ms + 20ms (exponential backoff)
      expect(endTime - startTime).toBeGreaterThan(25);
      expect(mockFn).toHaveBeenCalledTimes(3);
    });
  });
});

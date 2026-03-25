import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Ad402Slot } from '../Ad402Slot';
import { Ad402Provider } from '../Ad402Provider';
import * as utils from '../../utils';

// Mock the util function
jest.mock('../../utils', () => ({
    ...jest.requireActual('../../utils'),
    retryAsync: jest.fn(),
}));

const mockConfig = {
    websiteId: 'test-site-id',
    walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
    apiBaseUrl: 'https://test-api.ad402.io',
    theme: {
        primaryColor: '#000000',
        backgroundColor: '#ffffff',
        textColor: '#000000',
        borderColor: '#e5e5e5',
    }
};

describe('Ad402Slot Error Handling', () => {
    let originalOnLine: boolean;

    beforeEach(() => {
        jest.clearAllMocks();
        originalOnLine = navigator.onLine;

        // Reset online status
        Object.defineProperty(navigator, 'onLine', {
            configurable: true,
            value: true,
        });
    });

    afterEach(() => {
        Object.defineProperty(navigator, 'onLine', {
            configurable: true,
            value: originalOnLine,
        });
    });

    const TestWrapper = ({ children }: { children: React.ReactNode }) => (
        <Ad402Provider config={mockConfig}>{children}</Ad402Provider>
    );

    it('should render the loading state initially', () => {
        (utils.retryAsync as jest.Mock).mockImplementation(() => new Promise(() => { }));

        // Mock queue info fetch as resolving empty queue
        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        render(<TestWrapper><Ad402Slot slotId="slot-1" /></TestWrapper>);

        expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('should render offline UI if navigator is offline', async () => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });

        (utils.retryAsync as jest.Mock).mockRejectedValue(new Error('NETWORK_OFFLINE'));

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="slot-1" /></TestWrapper>);
        });

        expect(screen.getByText('Please check your internet connection.')).toBeInTheDocument();
    });

    it('should render error UI on API failure', async () => {
        const error = new Error('Test API Error');
        (utils.retryAsync as jest.Mock).mockRejectedValue(error);

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="slot-1" /></TestWrapper>);
        });

        expect(screen.getByText("We're having trouble loading this ad.")).toBeInTheDocument();
        expect(screen.getByText('Test API Error')).toBeInTheDocument();
    });

    it('should allow manual retry from error state', async () => {
        const error = new Error('Test API Error');
        // First call (fetchAdData) fails, second call (fetchQueueInfo) succeeds, third call (retry fetchAdData) succeeds
        (utils.retryAsync as jest.Mock)
            .mockRejectedValueOnce(error) // fetchAdData initial
            .mockResolvedValueOnce({ json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }) }) // fetchQueueInfo initial
            .mockResolvedValueOnce({ json: () => Promise.resolve({ hasAd: false }) }); // fetchAdData retry

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="slot-1" /></TestWrapper>);
        });

        const retryButton = screen.getByRole('button', { name: /Retry/i });
        expect(retryButton).toBeInTheDocument();

        await act(async () => {
            fireEvent.click(retryButton);
        });

        // Now expects 3 calls: 1 fetchAdData initial (failed) + 1 fetchQueueInfo initial + 1 fetchAdData retry
        expect(utils.retryAsync).toHaveBeenCalledTimes(3);
    });
});

describe('Ad402Provider - Stellar wallet address support', () => {
    it('should accept a valid Stellar public key (G... format)', () => {
        const stellarConfig = {
            websiteId: 'test-site-id',
            walletAddress: 'GBXXX2A7J3WQVMZFVGC2YDSKLVLQOWFPVZAZP3P3DPO6PT6WMKZAE7FH',
            apiBaseUrl: 'https://test-api.ad402.io',
        };

        const { container } = render(<Ad402Provider config={stellarConfig}><div>Test Content</div></Ad402Provider>);

        // Should render the children, not an error banner
        expect(screen.getByText('Test Content')).toBeInTheDocument();
        expect(container.querySelector('[style*="backgroundColor: #fee"]')).not.toBeInTheDocument();
    });

    it('should still accept a valid Ethereum address (0x... format)', () => {
        const ethConfig = {
            websiteId: 'test-site-id',
            walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
            apiBaseUrl: 'https://test-api.ad402.io',
        };

        const { container } = render(<Ad402Provider config={ethConfig}><div>Test Content</div></Ad402Provider>);

        // Should render the children, not an error banner
        expect(screen.getByText('Test Content')).toBeInTheDocument();
        expect(container.querySelector('[style*="backgroundColor: #fee"]')).not.toBeInTheDocument();
    });

    it('should reject an invalid address format', () => {
        const invalidConfig = {
            websiteId: 'test-site-id',
            walletAddress: 'not-a-valid-address',
            apiBaseUrl: 'https://test-api.ad402.io',
        };

        render(<Ad402Provider config={invalidConfig}><div>Test Content</div></Ad402Provider>);

        // Should render error message, not the children
        expect(screen.queryByText('Test Content')).not.toBeInTheDocument();
        expect(screen.getByText(/walletAddress must be a valid Ethereum \(0x\.\.\.\) or Stellar \(G\.\.\.\) address/)).toBeInTheDocument();
    });
});

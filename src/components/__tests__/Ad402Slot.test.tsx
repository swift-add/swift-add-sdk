import React from 'react';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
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

const TestWrapper = ({ children }: { children: React.ReactNode }) => (
    <Ad402Provider config={mockConfig}>{children}</Ad402Provider>
);

describe('Ad402Slot Error Handling', () => {
    let originalOnLine: boolean;

    beforeEach(() => {
        jest.clearAllMocks();
        originalOnLine = navigator.onLine;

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

    it('should render the loading state initially', () => {
        (utils.retryAsync as jest.Mock).mockImplementation(() => new Promise(() => { }));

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
        (utils.retryAsync as jest.Mock).mockRejectedValueOnce(error).mockResolvedValueOnce({
            json: () => Promise.resolve({ hasAd: false })
        });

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

        expect(utils.retryAsync).toHaveBeenCalledTimes(2);
    });
});

describe('Ad402Slot Empty State', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should render empty slot when no ad is available', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({ hasAd: false }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" price="0.25" size="banner" /></TestWrapper>);
        });

        expect(screen.getByText(/Ad Slot: my-slot/)).toBeInTheDocument();
        expect(screen.getByText(/0.25 USDC/)).toBeInTheDocument();
    });

    it('should render custom emptySlotComponent when provided', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({ hasAd: false }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(
                <TestWrapper>
                    <Ad402Slot
                        slotId="my-slot"
                        emptySlotComponent={<div>Custom Empty Slot</div>}
                    />
                </TestWrapper>
            );
        });

        expect(screen.getByText('Custom Empty Slot')).toBeInTheDocument();
    });

    it('should show queue count when slots are in queue', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({ hasAd: false }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 3, isAvailable: false }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" /></TestWrapper>);
        });

        expect(screen.getByText('3 in queue')).toBeInTheDocument();
    });

    it('should call onSlotClick when empty slot is clicked', async () => {
        const onSlotClick = jest.fn();

        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({ hasAd: false }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(
                <TestWrapper>
                    <Ad402Slot slotId="my-slot" onSlotClick={onSlotClick} />
                </TestWrapper>
            );
        });

        // Click the empty slot container
        const slotContainer = screen.getByText(/Ad Slot: my-slot/).closest('div');
        fireEvent.click(slotContainer!);

        expect(onSlotClick).toHaveBeenCalledWith('my-slot');
    });
});

describe('Ad402Slot Ad Display', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should render ad image when ad is available', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({
                hasAd: true,
                contentUrl: 'https://example.com/ad.jpg',
            }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" /></TestWrapper>);
        });

        const adImage = screen.getByRole('img', { name: /advertisement/i });
        expect(adImage).toBeInTheDocument();
        expect(adImage).toHaveAttribute('src', 'https://example.com/ad.jpg');
    });

    it('should show book next slot button when ad is displayed and slot is clickable', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({
                hasAd: true,
                contentUrl: 'https://example.com/ad.jpg',
            }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" clickable={true} /></TestWrapper>);
        });

        const bookButton = screen.getByTitle(/book next slot/i);
        expect(bookButton).toBeInTheDocument();
    });

    it('should not show book next slot button when clickable is false', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({
                hasAd: true,
                contentUrl: 'https://example.com/ad.jpg',
            }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" clickable={false} /></TestWrapper>);
        });

        expect(screen.queryByRole('button', { name: /book next slot/i })).not.toBeInTheDocument();
    });

    it('should call onAdLoad callback when ad is loaded', async () => {
        const onAdLoad = jest.fn();
        const adData = { hasAd: true, contentUrl: 'https://example.com/ad.jpg' };

        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve(adData),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" onAdLoad={onAdLoad} /></TestWrapper>);
        });

        expect(onAdLoad).toHaveBeenCalledWith(adData);
    });

    it('should call onAdError callback when ad fails to load', async () => {
        const onAdError = jest.fn();
        const error = new Error('API Error');

        (utils.retryAsync as jest.Mock).mockRejectedValue(error);

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" onAdError={onAdError} /></TestWrapper>);
        });

        expect(onAdError).toHaveBeenCalledWith(error);
    });

    it('should show queue count on book button when queue has items', async () => {
        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({
                hasAd: true,
                contentUrl: 'https://example.com/ad.jpg',
            }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 5, isAvailable: false }),
            } as any)
        );

        await act(async () => {
            render(<TestWrapper><Ad402Slot slotId="my-slot" clickable={true} /></TestWrapper>);
        });

        const bookButton = screen.getByRole('button');
        expect(bookButton).toHaveTextContent('5');
    });

    it('should call onSlotClick when book button is clicked', async () => {
        const onSlotClick = jest.fn();

        (utils.retryAsync as jest.Mock).mockResolvedValue({
            json: () => Promise.resolve({
                hasAd: true,
                contentUrl: 'https://example.com/ad.jpg',
            }),
        });

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(
                <TestWrapper>
                    <Ad402Slot slotId="my-slot" clickable={true} onSlotClick={onSlotClick} />
                </TestWrapper>
            );
        });

        const bookButton = screen.getByTitle(/book next slot/i);
        fireEvent.click(bookButton);

        expect(onSlotClick).toHaveBeenCalledWith('my-slot');
    });
});

describe('Ad402Slot Custom Components', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should render custom loadingComponent', () => {
        (utils.retryAsync as jest.Mock).mockImplementation(() => new Promise(() => {}));

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        render(
            <TestWrapper>
                <Ad402Slot slotId="my-slot" loadingComponent={<div>Custom Loading</div>} />
            </TestWrapper>
        );

        expect(screen.getByText('Custom Loading')).toBeInTheDocument();
    });

    it('should render custom errorComponent on error', async () => {
        (utils.retryAsync as jest.Mock).mockRejectedValue(new Error('fail'));

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ totalInQueue: 0, isAvailable: true }),
            } as any)
        );

        await act(async () => {
            render(
                <TestWrapper>
                    <Ad402Slot slotId="my-slot" errorComponent={<div>Custom Error</div>} />
                </TestWrapper>
            );
        });

        expect(screen.getByText('Custom Error')).toBeInTheDocument();
    });
});

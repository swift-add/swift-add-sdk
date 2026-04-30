import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Ad402Provider, useAd402Context, useAd402Config, useAd402Api } from '../Ad402Provider';

const validConfig = {
    websiteId: 'test-site',
    walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
};

const ConsumerComponent = () => {
    const { config, apiBaseUrl } = useAd402Context();
    return (
        <div>
            <span data-testid="website-id">{config.websiteId}</span>
            <span data-testid="api-url">{apiBaseUrl}</span>
        </div>
    );
};

describe('Ad402Provider', () => {
    it('renders children when config is valid', () => {
        render(
            <Ad402Provider config={validConfig}>
                <div>child content</div>
            </Ad402Provider>
        );
        expect(screen.getByText('child content')).toBeInTheDocument();
    });

    it('provides config and apiBaseUrl via context', () => {
        render(
            <Ad402Provider config={validConfig}>
                <ConsumerComponent />
            </Ad402Provider>
        );
        expect(screen.getByTestId('website-id')).toHaveTextContent('test-site');
        expect(screen.getByTestId('api-url')).toHaveTextContent('https://ad402.io');
    });

    it('uses custom apiBaseUrl when provided', () => {
        render(
            <Ad402Provider config={{ ...validConfig, apiBaseUrl: 'https://custom.api.io' }}>
                <ConsumerComponent />
            </Ad402Provider>
        );
        expect(screen.getByTestId('api-url')).toHaveTextContent('https://custom.api.io');
    });

    it('shows error when websiteId is missing', () => {
        const config = { walletAddress: validConfig.walletAddress } as any;
        render(
            <Ad402Provider config={config}>
                <div>child</div>
            </Ad402Provider>
        );
        expect(screen.getByText(/websiteId is required/i)).toBeInTheDocument();
        expect(screen.queryByText('child')).not.toBeInTheDocument();
    });

    it('shows error when walletAddress is missing', () => {
        const config = { websiteId: 'test-site' } as any;
        render(
            <Ad402Provider config={config}>
                <div>child</div>
            </Ad402Provider>
        );
        expect(screen.getByText(/walletAddress is required/i)).toBeInTheDocument();
    });

    it('shows error when walletAddress is invalid', () => {
        render(
            <Ad402Provider config={{ websiteId: 'test-site', walletAddress: 'not-an-address' }}>
                <div>child</div>
            </Ad402Provider>
        );
        expect(screen.getByText(/valid Ethereum address/i)).toBeInTheDocument();
    });
});

describe('useAd402Context', () => {
    it('throws when used outside provider', () => {
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const BadComponent = () => {
            useAd402Context();
            return null;
        };
        expect(() => render(<BadComponent />)).toThrow(
            'useAd402Context must be used within an Ad402Provider'
        );
        spy.mockRestore();
    });
});

describe('useAd402Config', () => {
    it('returns the config from context', () => {
        let capturedConfig: any;
        const Consumer = () => {
            capturedConfig = useAd402Config();
            return null;
        };
        render(
            <Ad402Provider config={validConfig}>
                <Consumer />
            </Ad402Provider>
        );
        expect(capturedConfig.websiteId).toBe('test-site');
        expect(capturedConfig.walletAddress).toBe(validConfig.walletAddress);
    });
});

describe('useAd402Api', () => {
    it('returns the apiBaseUrl from context', () => {
        let capturedUrl: string;
        const Consumer = () => {
            capturedUrl = useAd402Api();
            return null;
        };
        render(
            <Ad402Provider config={validConfig}>
                <Consumer />
            </Ad402Provider>
        );
        expect(capturedUrl!).toBe('https://ad402.io');
    });
});

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Ad402Provider, useAd402Context, useAd402Config, useAd402Api } from '../Ad402Provider';

const VALID_CONFIG = {
    websiteId: 'test-site',
    walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
};

describe('Ad402Provider', () => {
    it('should render children when config is valid', () => {
        render(
            <Ad402Provider config={VALID_CONFIG}>
                <div>Child Content</div>
            </Ad402Provider>
        );
        expect(screen.getByText('Child Content')).toBeInTheDocument();
    });

    it('should show error when websiteId is missing', () => {
        render(
            <Ad402Provider config={{ ...VALID_CONFIG, websiteId: '' }}>
                <div>Child Content</div>
            </Ad402Provider>
        );
        expect(screen.getByText(/websiteId is required/i)).toBeInTheDocument();
        expect(screen.queryByText('Child Content')).not.toBeInTheDocument();
    });

    it('should show error when walletAddress is missing', () => {
        render(
            <Ad402Provider config={{ ...VALID_CONFIG, walletAddress: '' }}>
                <div>Child Content</div>
            </Ad402Provider>
        );
        expect(screen.getByText(/walletAddress is required/i)).toBeInTheDocument();
    });

    it('should show error for invalid walletAddress format', () => {
        render(
            <Ad402Provider config={{ ...VALID_CONFIG, walletAddress: 'not-an-address' }}>
                <div>Child Content</div>
            </Ad402Provider>
        );
        expect(screen.getByText(/valid Ethereum address/i)).toBeInTheDocument();
    });

    it('should use default apiBaseUrl when not provided', () => {
        const TestChild = () => {
            const { apiBaseUrl } = useAd402Context();
            return <div>{apiBaseUrl}</div>;
        };

        render(
            <Ad402Provider config={VALID_CONFIG}>
                <TestChild />
            </Ad402Provider>
        );
        expect(screen.getByText('https://ad402.io')).toBeInTheDocument();
    });

    it('should use custom apiBaseUrl when provided', () => {
        const TestChild = () => {
            const { apiBaseUrl } = useAd402Context();
            return <div>{apiBaseUrl}</div>;
        };

        render(
            <Ad402Provider config={{ ...VALID_CONFIG, apiBaseUrl: 'https://custom.io' }}>
                <TestChild />
            </Ad402Provider>
        );
        expect(screen.getByText('https://custom.io')).toBeInTheDocument();
    });

    it('should provide config via context', () => {
        const TestChild = () => {
            const { config } = useAd402Context();
            return <div>{config.websiteId}</div>;
        };

        render(
            <Ad402Provider config={VALID_CONFIG}>
                <TestChild />
            </Ad402Provider>
        );
        expect(screen.getByText('test-site')).toBeInTheDocument();
    });
});

describe('useAd402Context', () => {
    it('should throw when used outside of Ad402Provider', () => {
        const TestChild = () => {
            useAd402Context();
            return null;
        };

        // Suppress console.error for this test
        jest.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => render(<TestChild />)).toThrow('useAd402Context must be used within an Ad402Provider');
        jest.restoreAllMocks();
    });
});

describe('useAd402Config', () => {
    it('should return the config from context', () => {
        const TestChild = () => {
            const config = useAd402Config();
            return <div>{config.websiteId}</div>;
        };

        render(
            <Ad402Provider config={VALID_CONFIG}>
                <TestChild />
            </Ad402Provider>
        );
        expect(screen.getByText('test-site')).toBeInTheDocument();
    });
});

describe('useAd402Api', () => {
    it('should return the apiBaseUrl from context', () => {
        const TestChild = () => {
            const apiBaseUrl = useAd402Api();
            return <div>{apiBaseUrl}</div>;
        };

        render(
            <Ad402Provider config={{ ...VALID_CONFIG, apiBaseUrl: 'https://my-api.io' }}>
                <TestChild />
            </Ad402Provider>
        );
        expect(screen.getByText('https://my-api.io')).toBeInTheDocument();
    });
});

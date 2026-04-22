import React from 'react';
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Ad402Provider, useAd402Context, useAd402Config, useAd402Api } from '../Ad402Provider';
import { Ad402Config } from '../../types';

// Test component to consume context
const TestConsumer = () => {
  const context = useAd402Context();
  const config = useAd402Config();
  const api = useAd402Api();
  
  return (
    <div>
      <div data-testid="api-base-url">{context.apiBaseUrl}</div>
      <div data-testid="website-id">{config.websiteId}</div>
      <div data-testid="wallet-address">{config.walletAddress}</div>
      <div data-testid="api-base-url-from-api">{api.apiBaseUrl}</div>
    </div>
  );
};

// Test component that throws when not in context
const TestConsumerWithoutProvider = () => {
  useAd402Context();
  return <div>Should not render</div>;
};

describe('Ad402Provider', () => {
  const mockConfig: Ad402Config = {
    websiteId: 'test-website',
    walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
    apiBaseUrl: 'https://test.api',
    theme: {
      primaryColor: '#000000',
      backgroundColor: '#ffffff',
      textColor: '#333333',
      borderColor: '#e5e5e5',
      fontFamily: 'Arial, sans-serif',
      borderRadius: 8
    },
    payment: {
      networks: ['polygon', 'ethereum'],
      defaultNetwork: 'polygon',
      recipientAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6'
    }
  };

  it('should render children with context provided', () => {
    render(
      <Ad402Provider config={mockConfig}>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('api-base-url')).toHaveTextContent('https://test.api');
    expect(screen.getByTestId('website-id')).toHaveTextContent('test-website');
    expect(screen.getByTestId('wallet-address')).toHaveTextContent('0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6');
    expect(screen.getByTestId('api-base-url-from-api')).toHaveTextContent('https://test.api');
  });

  it('should use default API base URL when not provided', () => {
    const configWithoutApiUrl = {
      websiteId: 'test-website',
      walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6'
    };

    render(
      <Ad402Provider config={configWithoutApiUrl}>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('api-base-url')).toHaveTextContent('https://ad402.io');
  });

  it('should throw error when hooks are used outside provider', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    
    expect(() => {
      render(<TestConsumerWithoutProvider />);
    }).toThrow('useAd402Context must be used within an Ad402Provider');
    
    consoleSpy.mockRestore();
  });

  it('should provide context through all hooks', () => {
    render(
      <Ad402Provider config={mockConfig}>
        <TestConsumer />
      </Ad402Provider>
    );

    // All hooks should provide the same data
    expect(screen.getByTestId('api-base-url')).toHaveTextContent('https://test.api');
    expect(screen.getByTestId('api-base-url-from-api')).toHaveTextContent('https://test.api');
  });

  it('should handle partial configuration with defaults', () => {
    const partialConfig: Ad402Config = {
      websiteId: 'partial-test',
      walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
      theme: {
        primaryColor: '#ff0000'
      }
    };

    render(
      <Ad402Provider config={partialConfig}>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('website-id')).toHaveTextContent('partial-test');
    expect(screen.getByTestId('api-base-url')).toHaveTextContent('https://ad402.io');
  });

  it('should re-render children when config changes', () => {
    const { rerender } = render(
      <Ad402Provider config={mockConfig}>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('website-id')).toHaveTextContent('test-website');

    const newConfig = { ...mockConfig, websiteId: 'new-website' };
    
    rerender(
      <Ad402Provider config={newConfig}>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('website-id')).toHaveTextContent('new-website');
  });

  it('should provide stable context reference', () => {
    let context1: any;
    let context2: any;

    const ContextChecker = () => {
      const context = useAd402Context();
      if (!context1) {
        context1 = context;
      } else {
        context2 = context;
      }
      return <div>Context checker</div>;
    };

    const { rerender } = render(
      <Ad402Provider config={mockConfig}>
        <ContextChecker />
      </Ad402Provider>
    );

    rerender(
      <Ad402Provider config={mockConfig}>
        <ContextChecker />
      </Ad402Provider>
    );

    // Context should be stable across re-renders
    expect(context1).toBe(context2);
  });

  it('should handle empty children', () => {
    render(<Ad402Provider config={mockConfig} />);
    
    // Should not throw error with empty children
    expect(document.body).toBeInTheDocument();
  });

  it('should handle multiple children', () => {
    render(
      <Ad402Provider config={mockConfig}>
        <div>Child 1</div>
        <div>Child 2</div>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByText('Child 1')).toBeInTheDocument();
    expect(screen.getByText('Child 2')).toBeInTheDocument();
    expect(screen.getByTestId('website-id')).toBeInTheDocument();
  });

  it('should provide correct API base URL from config', () => {
    const configWithCustomApi = {
      ...mockConfig,
      apiBaseUrl: 'https://custom-api.example.com'
    };

    render(
      <Ad402Provider config={configWithCustomApi}>
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('api-base-url')).toHaveTextContent('https://custom-api.example.com');
  });
});

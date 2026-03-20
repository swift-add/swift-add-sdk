import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Ad402Provider, useAd402Context } from '../Ad402Provider';

const TestConsumer = () => {
  const { config } = useAd402Context();

  return (
    <>
      <div data-testid="theme-border-color">{config.theme?.borderColor}</div>
      <div data-testid="theme-font-family">{config.theme?.fontFamily}</div>
      <div data-testid="payment-network">{config.payment?.defaultNetwork}</div>
      <div data-testid="payment-recipient">{config.payment?.recipientAddress}</div>
    </>
  );
};

describe('Ad402Provider', () => {
  it('merges nested theme defaults with partial theme overrides', () => {
    render(
      <Ad402Provider
        config={{
          websiteId: 'test-site-id',
          walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
          theme: {
            primaryColor: '#111111'
          }
        }}
      >
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('theme-border-color')).toHaveTextContent('#e5e5e5');
    expect(screen.getByTestId('theme-font-family')).toHaveTextContent('JetBrains Mono, monospace');
  });

  it('keeps wallet as payment recipient when recipientAddress is not provided', () => {
    render(
      <Ad402Provider
        config={{
          websiteId: 'test-site-id',
          walletAddress: '0x1111111111111111111111111111111111111111',
          payment: {
            defaultNetwork: 'ethereum'
          }
        }}
      >
        <TestConsumer />
      </Ad402Provider>
    );

    expect(screen.getByTestId('payment-network')).toHaveTextContent('ethereum');
    expect(screen.getByTestId('payment-recipient')).toHaveTextContent('0x1111111111111111111111111111111111111111');
  });

  it('renders configuration errors when apiBaseUrl is invalid', () => {
    render(
      <Ad402Provider
        config={{
          websiteId: 'test-site-id',
          walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
          apiBaseUrl: 'not-a-valid-url'
        }}
      >
        <div>Provider Child</div>
      </Ad402Provider>
    );

    expect(screen.getByText('Ad402 Configuration Error:')).toBeInTheDocument();
    expect(screen.getByText('apiBaseUrl must be a valid URL')).toBeInTheDocument();
    expect(screen.queryByText('Provider Child')).not.toBeInTheDocument();
  });
});

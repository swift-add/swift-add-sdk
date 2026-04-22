import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Ad402Provider, Ad402Slot } from '../index';
import { server } from '../test/setup/msw-setup';
import { rest } from 'msw';

const mockConfig = {
  websiteId: 'test-website',
  walletAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
  apiBaseUrl: 'https://ad402.io'
};

const TestWrapper = ({ children }: { children: React.ReactNode }) => (
  <Ad402Provider config={mockConfig}>
    {children}
  </Ad402Provider>
);

describe('API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Successful API interactions', () => {
    it('should load ad data successfully', async () => {
      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-ad" />
        </TestWrapper>
      );

      // Initially shows loading
      expect(screen.getByText('Loading...')).toBeInTheDocument();

      // Wait for ad to load
      await waitFor(() => {
        expect(screen.getByRole('img')).toBeInTheDocument();
      });

      // Should display ad content
      const adImage = screen.getByRole('img');
      expect(adImage).toHaveAttribute('src', 'https://example.com/ad-content.jpg');
    });

    it('should show empty slot when no ad is available', async () => {
      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-no-ad" />
        </TestWrapper>
      );

      // Initially shows loading
      expect(screen.getByText('Loading...')).toBeInTheDocument();

      // Wait for empty slot state
      await waitFor(() => {
        expect(screen.getByText('Ad Space Available')).toBeInTheDocument();
      });
    });

    it('should display queue information when slot is in queue', async () => {
      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-queue" />
        </TestWrapper>
      );

      // Wait for queue information
      await waitFor(() => {
        expect(screen.getByText(/Position in queue:/)).toBeInTheDocument();
        expect(screen.getByText('2 of 5')).toBeInTheDocument();
      });
    });

    it('should handle multiple slots independently', async () => {
      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-ad" data-testid="slot-with-ad" />
          <Ad402Slot slotId="test-slot-no-ad" data-testid="slot-no-ad" />
        </TestWrapper>
      );

      // Wait for both slots to load
      await waitFor(() => {
        expect(screen.getByTestId('slot-with-ad').querySelector('img')).toBeInTheDocument();
        expect(screen.getByTestId('slot-no-ad')).toHaveTextContent('Ad Space Available');
      });
    });
  });

  describe('Error handling', () => {
    it('should handle API errors gracefully', async () => {
      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-error" />
        </TestWrapper>
      );

      // Wait for error state
      await waitFor(() => {
        expect(screen.getByText("We're having trouble loading this ad.")).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
      });
    });

    it('should allow retry after error', async () => {
      // Mock server to fail first, then succeed
      server.use(
        rest.get('https://ad402.io/api/ads/test-slot-retry', (req, res, ctx) => {
          return res(
            ctx.status(500),
            ctx.json({ error: 'Internal Server Error' })
          );
        })
      );

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-retry" />
        </TestWrapper>
      );

      // Wait for error state
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
      });

      // Reset server handler to succeed
      server.resetHandlers();
      server.use(
        rest.get('https://ad402.io/api/ads/test-slot-retry', (req, res, ctx) => {
          return res(
            ctx.status(200),
            ctx.json({ hasAd: false })
          );
        })
      );

      // Click retry button
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
      });

      // Should show empty slot after successful retry
      await waitFor(() => {
        expect(screen.getByText('Ad Space Available')).toBeInTheDocument();
      });
    });

    it('should handle network timeouts', async () => {
      // Mock slow response
      server.use(
        rest.get('https://ad402.io/api/ads/test-slot-timeout', (req, res, ctx) => {
          return res(
            ctx.delay(10000), // 10 second delay
            ctx.status(200),
            ctx.json({ hasAd: false })
          );
        })
      );

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-timeout" />
        </TestWrapper>
      );

      // Should show timeout error after some time
      await waitFor(
        () => {
          expect(screen.getByText(/Request timed out/)).toBeInTheDocument();
        },
        { timeout: 6000 }
      );
    });
  });

  describe('User interactions', () => {
    it('should handle slot click when clickable', async () => {
      const onSlotClick = jest.fn();

      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-no-ad" 
            clickable={true}
            onSlotClick={onSlotClick}
          />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Ad Space Available')).toBeInTheDocument();
      });

      // Click the slot
      await act(async () => {
        fireEvent.click(screen.getByText('Ad Space Available'));
      });

      expect(onSlotClick).toHaveBeenCalledWith('test-slot-no-ad');
    });

    it('should not handle click when not clickable', async () => {
      const onSlotClick = jest.fn();

      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-no-ad" 
            clickable={false}
            onSlotClick={onSlotClick}
          />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Ad Space Available')).toBeInTheDocument();
      });

      // Try to click the slot
      await act(async () => {
        fireEvent.click(screen.getByText('Ad Space Available'));
      });

      expect(onSlotClick).not.toHaveBeenCalled();
    });

    it('should call onAdLoad when ad loads successfully', async () => {
      const onAdLoad = jest.fn();

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-ad" onAdLoad={onAdLoad} />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(onAdLoad).toHaveBeenCalledWith(
          expect.objectContaining({
            hasAd: true,
            contentUrl: 'https://example.com/ad-content.jpg'
          })
        );
      });
    });

    it('should call onAdError when ad fails to load', async () => {
      const onAdError = jest.fn();

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-error" onAdError={onAdError} />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(onAdError).toHaveBeenCalledWith(expect.any(Error));
      });
    });
  });

  describe('Custom components', () => {
    it('should render custom loading component', () => {
      const CustomLoading = () => <div>Custom Loading...</div>;

      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-with-ad" 
            loadingComponent={<CustomLoading />}
          />
        </TestWrapper>
      );

      expect(screen.getByText('Custom Loading...')).toBeInTheDocument();
    });

    it('should render custom error component', async () => {
      const CustomError = () => <div>Custom Error Message</div>;

      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-error" 
            errorComponent={<CustomError />}
          />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Custom Error Message')).toBeInTheDocument();
      });
    });

    it('should render custom empty slot component', async () => {
      const CustomEmpty = () => <div>Custom Empty Slot</div>;

      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-no-ad" 
            emptySlotComponent={<CustomEmpty />}
          />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Custom Empty Slot')).toBeInTheDocument();
      });
    });
  });

  describe('Theme and styling', () => {
    it('should apply custom theme colors', async () => {
      const themedConfig = {
        ...mockConfig,
        theme: {
          primaryColor: '#ff0000',
          backgroundColor: '#00ff00',
          textColor: '#0000ff',
          borderColor: '#ff00ff'
        }
      };

      render(
        <Ad402Provider config={themedConfig}>
          <Ad402Slot slotId="test-slot-no-ad" />
        </Ad402Provider>
      );

      await waitFor(() => {
        const slotElement = screen.getByText('Ad Space Available').closest('div');
        expect(slotElement).toHaveStyle('background-color: #00ff00');
        expect(slotElement).toHaveStyle('color: #0000ff');
        expect(slotElement).toHaveStyle('border-color: #ff00ff');
      });
    });

    it('should apply custom CSS class', async () => {
      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-no-ad" className="custom-ad-slot" />
        </TestWrapper>
      );

      await waitFor(() => {
        const slotElement = screen.getByText('Ad Space Available').closest('div');
        expect(slotElement).toHaveClass('custom-ad-slot');
      });
    });

    it('should apply custom dimensions', async () => {
      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-no-ad" 
            dimensions={{ width: 300, height: 250 }}
          />
        </TestWrapper>
      );

      await waitFor(() => {
        const slotElement = screen.getByText('Ad Space Available').closest('div');
        expect(slotElement).toHaveStyle('width: 300px');
        expect(slotElement).toHaveStyle('height: 250px');
      });
    });
  });

  describe('Analytics tracking', () => {
    it('should track ad view events', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch');

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-ad" />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByRole('img')).toBeInTheDocument();
      });

      // Check if analytics was called
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://ad402.io/api/analytics',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"event":"view"')
        })
      );

      fetchSpy.mockRestore();
    });

    it('should track ad click events', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch');

      render(
        <TestWrapper>
          <Ad402Slot 
            slotId="test-slot-with-ad" 
            clickable={true}
          />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByRole('img')).toBeInTheDocument();
      });

      // Click the ad
      await act(async () => {
        fireEvent.click(screen.getByRole('img'));
      });

      // Check if click analytics was called
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://ad402.io/api/analytics',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"event":"click"')
        })
      );

      fetchSpy.mockRestore();
    });
  });

  describe('Offline behavior', () => {
    it('should show offline message when navigator is offline', async () => {
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: false,
      });

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-ad" />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Please check your internet connection.')).toBeInTheDocument();
      });
    });

    it('should retry automatically when coming back online', async () => {
      let isOnline = false;
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        get: () => isOnline,
      });

      render(
        <TestWrapper>
          <Ad402Slot slotId="test-slot-with-ad" />
        </TestWrapper>
      );

      // Should show offline message
      await waitFor(() => {
        expect(screen.getByText('Please check your internet connection.')).toBeInTheDocument();
      });

      // Simulate coming back online
      isOnline = true;
      window.dispatchEvent(new Event('online'));

      // Should retry and load the ad
      await waitFor(() => {
        expect(screen.getByRole('img')).toBeInTheDocument();
      });
    });
  });
});

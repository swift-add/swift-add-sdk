import { beforeAll, afterAll, afterEach } from '@jest/globals';
import { setupServer } from 'msw/node';
import { rest } from 'msw';

// Mock API handlers
const handlers = [
  // Ad data endpoint
  rest.get('https://ad402.io/api/ads/:slotId', (req, res, ctx) => {
    const { slotId } = req.params;
    
    if (slotId === 'test-slot-with-ad') {
      return res(
        ctx.status(200),
        ctx.json({
          hasAd: true,
          contentUrl: 'https://example.com/ad-content.jpg',
          expiresAt: Date.now() + 86400000, // 24 hours from now
          placementId: 'test-placement-id',
          amountPaid: '10.00',
          advertiserAddress: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
          slotInfo: {
            id: 'test-slot-id',
            slotIdentifier: 'test-slot-with-ad',
            size: 'banner',
            width: 728,
            height: 90
          }
        })
      );
    }
    
    if (slotId === 'test-slot-no-ad') {
      return res(
        ctx.status(200),
        ctx.json({
          hasAd: false
        })
      );
    }
    
    if (slotId === 'test-slot-error') {
      return res(
        ctx.status(500),
        ctx.json({
          error: 'Internal Server Error',
          message: 'Failed to fetch ad data'
        })
      );
    }
    
    // Default response
    return res(
      ctx.status(200),
      ctx.json({
        hasAd: false
      })
    );
  }),

  // Queue info endpoint
  rest.get('https://ad402.io/api/queue-info/:slotId', (req, res, ctx) => {
    const { slotId } = req.params;
    
    if (slotId === 'test-slot-with-queue') {
      return res(
        ctx.status(200),
        ctx.json({
          slotId,
          position: 2,
          totalInQueue: 5,
          nextActivation: new Date(Date.now() + 3600000).toISOString(),
          isAvailable: false
        })
      );
    }
    
    if (slotId === 'test-slot-available') {
      return res(
        ctx.status(200),
        ctx.json({
          slotId,
          position: 0,
          totalInQueue: 0,
          isAvailable: true
        })
      );
    }
    
    if (slotId === 'test-slot-queue-error') {
      return res(
        ctx.status(500),
        ctx.json({
          error: 'Internal Server Error',
          message: 'Failed to fetch queue info'
        })
      );
    }
    
    // Default response
    return res(
      ctx.status(200),
      ctx.json({
        slotId,
        position: 0,
        totalInQueue: 0,
        isAvailable: true
      })
    );
  }),

  // Analytics endpoint
  rest.post('https://ad402.io/api/analytics', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        success: true,
        message: 'Event tracked successfully'
      })
    );
  }),

  // Custom API base URL handlers
  rest.get('https://test-api.ad402.io/api/ads/:slotId', (req, res, ctx) => {
    const { slotId } = req.params;
    
    if (slotId === 'slot-1') {
      return res(
        ctx.status(200),
        ctx.json({
          hasAd: false
        })
      );
    }
    
    return res(
      ctx.status(200),
      ctx.json({
        hasAd: false
      })
    );
  }),

  rest.get('https://test-api.ad402.io/api/queue-info/:slotId', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        slotId: req.params.slotId,
        position: 0,
        totalInQueue: 0,
        isAvailable: true
      })
    );
  })
];

// Setup MSW server
export const server = setupServer(...handlers);

// Jest setup hooks
beforeAll(() => {
  server.listen({
    onUnhandledRequest: 'error',
  });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

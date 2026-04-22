# Testing Guide

This document provides comprehensive information about the testing infrastructure and how to run tests for the ad402-sdk package.

## Overview

The ad402-sdk package includes a comprehensive test suite that covers:
- Unit tests for utility functions
- Component tests for React components
- Integration tests for API interactions
- End-to-end testing scenarios

## Test Structure

```
src/
  __tests__/
    integration/
      api-interactions.test.tsx    # Integration tests
  components/
    __tests__/
      Ad402ErrorBoundary.test.tsx  # Error boundary tests
      Ad402Provider.test.tsx      # Provider component tests
      Ad402Slot.test.tsx           # Slot component tests
  utils/
    __tests__/
      index.test.ts                # Utility function tests
  test/
    setup/
      msw-setup.ts                 # MSW API mocking setup
```

## Testing Tools

### Core Testing Framework
- **Jest**: Test runner and assertion library
- **React Testing Library**: Component testing utilities
- **MSW (Mock Service Worker)**: API mocking

### Configuration Files
- `jest.config.js`: Jest configuration with TypeScript support
- `jest.setup.js`: Global test setup including MSW
- `package.json`: Test scripts and dependencies

## Running Tests

### Basic Test Commands

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage

# Generate HTML coverage report
npm run test:coverage:report

# Check coverage threshold
npm run test:coverage:check
```

### Individual Test Suites

```bash
# Run utility tests only
npm test -- src/utils/__tests__

# Run component tests only
npm test -- src/components/__tests__

# Run integration tests only
npm test -- src/__tests__/integration
```

## Test Coverage

### Coverage Requirements
- **Target Coverage**: 80% minimum
- **Coverage Reports**: HTML, text, and LCOV formats
- **CI/CD Integration**: Automated coverage checks in GitHub Actions

### Coverage Reports
Coverage reports are generated in the `coverage/` directory:
- `coverage/lcov-report/index.html`: Interactive HTML report
- `coverage/lcov.info`: LCOV format for CI integration

## API Mocking with MSW

### Mock Server Setup
The test suite uses MSW to mock API responses. Mock handlers are defined in `src/test/setup/msw-setup.ts`.

### Available Mock Endpoints

#### Ad Data Endpoint
```
GET https://ad402.io/api/ads/:slotId
```

**Test Scenarios:**
- `test-slot-with-ad`: Returns active ad data
- `test-slot-no-ad`: Returns empty slot
- `test-slot-error`: Returns 500 error

#### Queue Info Endpoint
```
GET https://ad402.io/api/queue-info/:slotId
```

**Test Scenarios:**
- `test-slot-with-queue`: Returns queue position
- `test-slot-available`: Returns available slot
- `test-slot-queue-error`: Returns 500 error

#### Analytics Endpoint
```
POST https://ad402.io/api/analytics
```

Always returns success response for event tracking.

### Custom Mock Handlers

You can override mock handlers in individual tests:

```typescript
import { server } from '../test/setup/msw-setup';
import { rest } from 'msw';

// Override handler for specific test
server.use(
  rest.get('https://ad402.io/api/ads/custom-slot', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({ hasAd: false, customData: 'test' })
    );
  })
);
```

## Test Patterns

### Component Testing

#### Basic Component Test
```typescript
import { render, screen } from '@testing-library/react';
import { Ad402Provider } from '../Ad402Provider';

it('should render provider with children', () => {
  render(
    <Ad402Provider config={mockConfig}>
      <div>Test Child</div>
    </Ad402Provider>
  );

  expect(screen.getByText('Test Child')).toBeInTheDocument();
});
```

#### Async Component Testing
```typescript
import { render, screen, waitFor } from '@testing-library/react';
import { Ad402Slot } from '../Ad402Slot';

it('should load ad data asynchronously', async () => {
  render(<Ad402Slot slotId="test-slot-with-ad" />);

  // Wait for async operation
  await waitFor(() => {
    expect(screen.getByRole('img')).toBeInTheDocument();
  });
});
```

### Utility Function Testing

#### Pure Function Tests
```typescript
import { formatPrice, isValidUrl } from '../utils';

describe('Utility Functions', () => {
  it('should format price correctly', () => {
    expect(formatPrice('10.00')).toBe('10.00 USDC');
  });

  it('should validate URLs', () => {
    expect(isValidUrl('https://example.com')).toBe(true);
    expect(isValidUrl('invalid-url')).toBe(false);
  });
});
```

### Integration Testing

#### API Integration Tests
```typescript
import { render, screen, waitFor } from '@testing-library/react';
import { Ad402Provider, Ad402Slot } from '../index';

it('should handle API errors gracefully', async () => {
  render(
    <Ad402Provider config={mockConfig}>
      <Ad402Slot slotId="test-slot-error" />
    </Ad402Provider>
  );

  await waitFor(() => {
    expect(screen.getByText(/error/i)).toBeInTheDocument();
  });
});
```

## Best Practices

### Test Organization
1. **Group related tests** using `describe` blocks
2. **Use descriptive test names** that explain what is being tested
3. **Follow AAA pattern**: Arrange, Act, Assert
4. **Keep tests focused** on a single behavior

### Mock Management
1. **Reset mocks** between tests using `beforeEach`
2. **Use specific mock implementations** rather than global ones
3. **Clean up side effects** in `afterEach` if needed
4. **Test both success and failure scenarios**

### Async Testing
1. **Use `waitFor`** for async operations
2. **Avoid `setTimeout`** in favor of `waitFor`
3. **Mock async dependencies** like fetch and timers
4. **Test loading and error states**

### Component Testing
1. **Test user behavior**, not implementation details
2. **Use semantic queries** (`getByRole`, `getByText`)
3. **Avoid testing internal state** directly
4. **Test accessibility** using semantic HTML

## Debugging Tests

### Common Issues

#### Test Timing Issues
```typescript
// Use waitFor instead of setTimeout
await waitFor(() => {
  expect(element).toBeInTheDocument();
}, { timeout: 5000 });
```

#### Mock Not Working
```typescript
// Ensure mocks are properly reset
beforeEach(() => {
  jest.clearAllMocks();
  server.resetHandlers();
});
```

#### Async State Not Updated
```typescript
// Use act for state updates
await act(async () => {
  fireEvent.click(button);
});
```

### Debug Tools

#### Jest Debug Mode
```bash
# Run tests with Node debugger
node --inspect-brk node_modules/.bin/jest --runInBand
```

#### Console Logging
```typescript
// Debug component renders
import { debug } from '@testing-library/react';

debug(screen.getByTestId('component'));
```

#### Test Coverage Debugging
```bash
# Generate detailed coverage report
npm run test:coverage:report

# View coverage in browser
open coverage/lcov-report/index.html
```

## Continuous Integration

### GitHub Actions
The test suite runs automatically on:
- Push to `main` and `develop` branches
- Pull requests to `main` and `develop` branches

### CI Checks
1. **Test execution** on Node.js 18.x and 20.x
2. **Coverage threshold** validation (80% minimum)
3. **Type checking** with TypeScript compiler
4. **Build verification** to ensure package builds correctly

### Coverage Reporting
Coverage reports are automatically uploaded to Codecov for visualization and trend tracking.

## Contributing Tests

### Adding New Tests

1. **Unit Tests**: Add to appropriate `__tests__` directory
2. **Component Tests**: Add to `src/components/__tests__/`
3. **Integration Tests**: Add to `src/__tests__/integration/`
4. **API Mocks**: Update `src/test/setup/msw-setup.ts` if needed

### Test Requirements
- All new features must include tests
- Tests should maintain 80% coverage minimum
- Follow existing test patterns and naming conventions
- Include both positive and negative test cases

### Review Checklist
- [ ] Tests cover all new code paths
- [ ] Tests are deterministic and repeatable
- [ ] Tests use appropriate mocking strategies
- [ ] Tests follow accessibility best practices
- [ ] Coverage threshold is maintained

## Troubleshooting

### Common Test Failures

#### MSW Server Not Started
```typescript
// Ensure MSW setup is imported
import './src/test/setup/msw-setup';
```

#### TypeScript Compilation Errors
```bash
# Check TypeScript configuration
npm run type-check
```

#### Missing Dependencies
```bash
# Install test dependencies
npm install --save-dev @testing-library/react @testing-library/jest-dom msw
```

### Getting Help
- Check Jest documentation: https://jestjs.io/docs/getting-started
- React Testing Library: https://testing-library.com/docs/react-testing-library/intro/
- MSW Documentation: https://mswjs.io/docs/getting-started

## Performance Considerations

### Test Performance
- Use `--runInBand` for debugging flaky tests
- Limit mock data size to reduce memory usage
- Use selective test runs during development
- Optimize test file organization for parallel execution

### Coverage Performance
- Exclude test files from coverage calculations
- Use appropriate coverage reporters for CI vs local
- Monitor coverage trends over time
- Focus on critical path coverage rather than blanket metrics

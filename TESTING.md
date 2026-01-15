# Testing Infrastructure

This document describes the testing, coverage, and performance measurement infrastructure for the Jigitty project.

## Philosophy

**Test-Driven Development (TDD)**: All production code is written using strict TDD discipline:
1. Write a failing test first
2. Implement the minimum code to make it pass
3. Refactor for clarity and maintainability
4. Repeat

**Coverage Requirements**: Minimum 90% coverage for functions, lines, and statements; 85% for branches (enforced in `jest.config.js`).

**Performance Monitoring**: All subsystems have benchmark tests that track performance over time and detect regressions.

## Test Organization

```
tests/
├── unit/                    # Unit tests for individual components
│   ├── core/               # Core data model tests (Blob, Tree, Commit)
│   ├── storage/            # Storage backend tests (all 3 implementations)
│   ├── merge/              # Merge engine tests
│   └── api/                # Repository API tests
├── integration/            # Integration tests across subsystems
│   ├── workflows.test.ts   # Common version control workflows
│   ├── storage.test.ts     # Cross-backend compatibility
│   └── merge.test.ts       # End-to-end merge scenarios
└── benchmarks/             # Performance benchmarks
    ├── storage.bench.ts    # Storage backend performance
    ├── merge.bench.ts      # Merge algorithm performance
    └── api.bench.ts        # Repository API performance
```

## Running Tests

### All Tests
```bash
npm test
```
Runs the complete test suite with default settings.

### Watch Mode (TDD)
```bash
npm run test:watch
```
Runs tests in watch mode - automatically re-runs tests when files change. **Primary command for TDD workflow.**

### Unit Tests Only
```bash
npm run test:unit
```
Runs only unit tests (fast, isolated component tests).

### Integration Tests Only
```bash
npm run test:integration
```
Runs integration tests (slower, cross-subsystem tests).

### Coverage Report
```bash
npm run test:coverage
```
Generates full coverage report in `coverage/` directory. Reports:
- Text summary to console
- HTML report in `coverage/lcov-report/index.html`
- LCOV format for CI integration
- JSON format for programmatic analysis

### Coverage with Browser Report
```bash
npm run test:coverage:report
```
Generates coverage and automatically opens the HTML report in your browser.

## Performance Testing

### Run Benchmarks
```bash
npm run perf
# or
npm run test:benchmarks
```
Runs all benchmark tests. Benchmarks run serially (`--runInBand`) to avoid interference.

### Generate Performance Report
```bash
npm run perf:report
```
Runs benchmarks and generates a detailed performance report with:
- Execution time statistics (min, max, mean, median, p95)
- Comparison to baseline (if available)
- Trend analysis over time
- Regression warnings

**Note**: The performance report script will be created in `scripts/generate-perf-report.js`.

## Coverage Thresholds

Enforced in `jest.config.js`:
- **Branches**: 85%
- **Functions**: 90%
- **Lines**: 90%
- **Statements**: 90%

Tests will **fail** if coverage drops below these thresholds.

## Build Scripts

### Full Build
```bash
npm run build
```
Builds all output formats:
- ESM (dist/esm/)
- CommonJS (dist/cjs/)
- Type definitions (dist/types/)

### Clean Build
```bash
npm run build:clean
```
Removes all build artifacts before building.

### Individual Builds
```bash
npm run build:esm    # ES modules only
npm run build:cjs    # CommonJS only
npm run build:types  # Type definitions only
```

## Type Checking

### Check Types
```bash
npm run typecheck
```
Runs TypeScript compiler in type-check mode (no emit). Verifies all types are correct without building.

## Linting

### Check Lint Errors
```bash
npm run lint
```
Runs ESLint to check for code quality issues.

### Fix Lint Errors
```bash
npm run lint:fix
```
Automatically fixes fixable ESLint errors.

## Pre-Publish Validation

```bash
npm run prepublishOnly
```
Runs automatically before publishing to npm. Executes:
1. Full build (all formats)
2. Complete test suite with coverage
3. Fails if coverage thresholds not met

## TDD Workflow (Recommended)

1. **Start watch mode**: `npm run test:watch`
2. **Write a failing test** in appropriate `tests/` subdirectory
3. **Implement code** in `src/` to make test pass
4. **See test pass** automatically in watch mode
5. **Refactor** with confidence (tests re-run automatically)
6. **Check coverage** periodically: `npm run test:coverage`
7. **Run benchmarks** when implementing performance-critical code: `npm run perf`

## Continuous Integration

The following commands are designed for CI environments:

```bash
# Install dependencies
npm ci

# Type check
npm run typecheck

# Lint
npm run lint

# Test with coverage
npm run test:coverage

# Build
npm run build

# Performance benchmarks
npm run perf:report
```

## Performance Baseline

The first time `npm run perf` is run, it establishes a baseline. Subsequent runs compare against this baseline to detect regressions.

**Regression Threshold**: >10% slower than baseline triggers a warning.

To reset the baseline, delete `tests/benchmarks/.baseline.json` and re-run benchmarks.

## Test Configuration

See `jest.config.js` for detailed Jest configuration including:
- ESM support with ts-jest
- Coverage collection settings
- Coverage thresholds
- Test timeout (10s default)
- Slow test threshold (2s warning)
- Reporter configuration

## Writing Tests

### Unit Test Example
```typescript
import { createBlob } from '../../src/core/blob';

describe('Blob', () => {
  it('should create a blob with content-addressed hash', async () => {
    const blob = await createBlob('test content');
    expect(blob.hash).toBeDefined();
    expect(blob.content).toBe('test content');
  });
});
```

### Integration Test Example
```typescript
import { Repository } from '../../src/api/repository';

describe('Version Control Workflow', () => {
  it('should support commit, branch, and merge', async () => {
    const repo = await Repository.init('/tmp/test-repo');
    await repo.writeFile('README.md', '# Test');
    const commit1 = await repo.commit('Initial commit');
    
    await repo.branch('feature');
    await repo.checkout('feature');
    await repo.writeFile('feature.txt', 'New feature');
    const commit2 = await repo.commit('Add feature');
    
    await repo.checkout('main');
    const result = await repo.merge('feature');
    expect(result.conflicts).toHaveLength(0);
  });
});
```

### Benchmark Test Example
```typescript
import { createBlob } from '../../src/core/blob';
import { measurePerformance } from '../helpers/perf-utils';

describe('Blob Performance', () => {
  it('should create 1000 blobs in < 100ms', async () => {
    const duration = await measurePerformance(async () => {
      for (let i = 0; i < 1000; i++) {
        await createBlob(`content ${i}`);
      }
    });
    
    expect(duration).toBeLessThan(100);
  });
});
```

## Next Steps

After setting up the testing infrastructure:

1. **Implement Core Data Model** (Blob, Tree, Commit) with unit tests
2. **Implement Storage Backends** (all 3 simultaneously) with shared test suite
3. **Implement Merge Engine** with strategy tests
4. **Implement Repository API** with integration tests
5. **Add Benchmarks** for each subsystem as implemented

All implementation follows TDD: test first, then implementation.

# Performance Benchmarking Architecture

**Version**: 1.0.0  
**Date**: January 15, 2026  
**Subsystem**: Performance Benchmarking  
**Dependencies**: All subsystems (test harness)

## Purpose

The Performance Benchmarking Subsystem provides automated performance testing, measurement, and regression detection for Jigitty. It defines realistic use case scenarios, measures key metrics, and tracks performance trends over time.

## Responsibilities

1. **Scenario Definition**: Define realistic workload patterns
2. **Metrics Collection**: Measure time, memory, and throughput
3. **Automated Execution**: Run benchmarks consistently
4. **Results Reporting**: Generate human-readable reports
5. **Trend Tracking**: Compare against historical baselines
6. **Regression Detection**: Alert on performance degradation
7. **Documentation**: Provide performance characteristics for users

## Non-Responsibilities

- Production monitoring (this is for development-time testing)
- User-facing analytics
- Real-time performance profiling
- Optimization implementation (only measurement)

## Architecture

### Type: BenchmarkScenario

```typescript
/**
 * Defines a realistic usage scenario for performance testing.
 */
export interface BenchmarkScenario {
  /** Unique scenario identifier */
  readonly id: string;

  /** Human-readable name */
  readonly name: string;

  /** Detailed description of what this scenario tests */
  readonly description: string;

  /** Category for grouping scenarios */
  readonly category: 'storage' | 'merge' | 'api' | 'integration';

  /** Estimated runtime (for timeout configuration) */
  readonly estimatedDuration: number; // milliseconds

  /**
   * Setup function (runs once before benchmark).
   * Returns context data needed by the benchmark.
   */
  setup: () => Promise<any>;

  /**
   * The benchmark function to measure.
   * Receives context from setup().
   */
  run: (context: any) => Promise<void>;

  /**
   * Cleanup function (runs after benchmark).
   */
  teardown: (context: any) => Promise<void>;

  /**
   * Expected performance characteristics for validation.
   */
  expectations?: {
    maxDuration?: number; // milliseconds
    maxMemory?: number;   // bytes
  };
}
```

### Type: BenchmarkResult

```typescript
/**
 * Results from running a single benchmark scenario.
 */
export interface BenchmarkResult {
  readonly scenario: string;        // Scenario ID
  readonly timestamp: number;       // When benchmark was run
  readonly duration: number;        // milliseconds
  readonly memoryUsed: number;      // bytes
  readonly operations?: number;     // Operation count (if applicable)
  readonly throughput?: number;     // ops/sec (if operations is set)
  readonly samples: number;         // Number of iterations
  readonly passed: boolean;         // Met expectations?
  readonly error?: string;          // Error message if failed
}
```

### Class: BenchmarkRunner

```typescript
/**
 * Executes benchmark scenarios and collects results.
 */
export class BenchmarkRunner {
  private scenarios: Map<string, BenchmarkScenario> = new Map();
  private results: BenchmarkResult[] = [];

  /**
   * Register a benchmark scenario.
   */
  register(scenario: BenchmarkScenario): void {
    if (this.scenarios.has(scenario.id)) {
      throw new Error(`Scenario already registered: ${scenario.id}`);
    }
    this.scenarios.set(scenario.id, scenario);
  }

  /**
   * Register multiple scenarios.
   */
  registerAll(scenarios: BenchmarkScenario[]): void {
    for (const scenario of scenarios) {
      this.register(scenario);
    }
  }

  /**
   * Run a specific scenario.
   * @param scenarioId - Scenario to run
   * @param samples - Number of times to run (for averaging)
   */
  async runScenario(scenarioId: string, samples = 1): Promise<BenchmarkResult> {
    const scenario = this.scenarios.get(scenarioId);
    if (!scenario) {
      throw new Error(`Scenario not found: ${scenarioId}`);
    }

    console.log(`Running: ${scenario.name}...`);

    // Setup
    const context = await scenario.setup();

    // Warm-up run (not measured)
    if (samples > 1) {
      await scenario.run(context);
    }

    // Measured runs
    const durations: number[] = [];
    const memoryUsages: number[] = [];

    for (let i = 0; i < samples; i++) {
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const memBefore = process.memoryUsage ? process.memoryUsage().heapUsed : 0;
      const start = performance.now();

      await scenario.run(context);

      const end = performance.now();
      const memAfter = process.memoryUsage ? process.memoryUsage().heapUsed : 0;

      durations.push(end - start);
      memoryUsages.push(memAfter - memBefore);
    }

    // Teardown
    await scenario.teardown(context);

    // Calculate statistics
    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
    const avgMemory = memoryUsages.reduce((a, b) => a + b, 0) / memoryUsages.length;

    // Check expectations
    let passed = true;
    let error: string | undefined;

    if (scenario.expectations) {
      if (scenario.expectations.maxDuration && avgDuration > scenario.expectations.maxDuration) {
        passed = false;
        error = `Duration ${avgDuration.toFixed(2)}ms exceeds max ${scenario.expectations.maxDuration}ms`;
      }

      if (scenario.expectations.maxMemory && avgMemory > scenario.expectations.maxMemory) {
        passed = false;
        error = (error ? error + '; ' : '') +
          `Memory ${avgMemory} bytes exceeds max ${scenario.expectations.maxMemory} bytes`;
      }
    }

    const result: BenchmarkResult = {
      scenario: scenarioId,
      timestamp: Date.now(),
      duration: avgDuration,
      memoryUsed: avgMemory,
      samples,
      passed,
      error,
    };

    this.results.push(result);
    return result;
  }

  /**
   * Run all registered scenarios.
   * @param samples - Number of samples per scenario
   */
  async runAll(samples = 3): Promise<BenchmarkResult[]> {
    const results: BenchmarkResult[] = [];

    for (const scenario of this.scenarios.values()) {
      try {
        const result = await this.runScenario(scenario.id, samples);
        results.push(result);
      } catch (err: any) {
        // Record failed benchmark
        results.push({
          scenario: scenario.id,
          timestamp: Date.now(),
          duration: 0,
          memoryUsed: 0,
          samples: 0,
          passed: false,
          error: err.message,
        });
      }
    }

    return results;
  }

  /**
   * Get all collected results.
   */
  getResults(): BenchmarkResult[] {
    return [...this.results];
  }

  /**
   * Clear collected results.
   */
  clearResults(): void {
    this.results = [];
  }
}
```

### Class: BenchmarkReporter

```typescript
/**
 * Formats and reports benchmark results.
 */
export class BenchmarkReporter {
  /**
   * Generate a console report.
   */
  static printConsole(results: BenchmarkResult[]): void {
    console.log('\n========== BENCHMARK RESULTS ==========\n');

    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed).length;

    console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}\n`);

    for (const result of results) {
      const status = result.passed ? '✓' : '✗';
      const duration = result.duration.toFixed(2);
      const memory = this.formatBytes(result.memoryUsed);
      
      console.log(`${status} ${result.scenario}`);
      console.log(`  Duration: ${duration}ms`);
      console.log(`  Memory:   ${memory}`);
      
      if (result.throughput) {
        console.log(`  Throughput: ${result.throughput.toFixed(2)} ops/sec`);
      }

      if (result.error) {
        console.log(`  Error: ${result.error}`);
      }

      console.log('');
    }

    console.log('======================================\n');
  }

  /**
   * Generate a JSON report.
   */
  static toJSON(results: BenchmarkResult[]): string {
    return JSON.stringify({
      timestamp: Date.now(),
      results,
      summary: {
        total: results.length,
        passed: results.filter(r => r.passed).length,
        failed: results.filter(r => !r.passed).length,
      },
    }, null, 2);
  }

  /**
   * Generate a Markdown report.
   */
  static toMarkdown(results: BenchmarkResult[]): string {
    const lines: string[] = [];

    lines.push('# Benchmark Results\n');
    lines.push(`**Date**: ${new Date().toISOString()}\n`);
    
    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed).length;
    lines.push(`**Summary**: ${passed}/${results.length} passed\n`);

    lines.push('## Results\n');
    lines.push('| Scenario | Duration | Memory | Status |');
    lines.push('|----------|----------|---------|--------|');

    for (const result of results) {
      const status = result.passed ? '✅ Pass' : '❌ Fail';
      const duration = `${result.duration.toFixed(2)}ms`;
      const memory = this.formatBytes(result.memoryUsed);

      lines.push(`| ${result.scenario} | ${duration} | ${memory} | ${status} |`);
    }

    if (results.some(r => !r.passed)) {
      lines.push('\n## Failures\n');
      
      for (const result of results.filter(r => !r.passed)) {
        lines.push(`### ${result.scenario}\n`);
        lines.push(`- **Error**: ${result.error}\n`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Save results to a file.
   */
  static async saveToFile(results: BenchmarkResult[], filePath: string, format: 'json' | 'md' = 'json'): Promise<void> {
    const fs = await import('fs/promises');
    
    const content = format === 'json'
      ? this.toJSON(results)
      : this.toMarkdown(results);

    await fs.writeFile(filePath, content, 'utf8');
  }

  private static formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}
```

## Benchmark Scenarios

### Storage Benchmarks

```typescript
// benchmarks/scenarios/storage.ts

export const storageScenarios: BenchmarkScenario[] = [
  {
    id: 'storage-write-1000-small',
    name: 'Storage: Write 1000 Small Objects',
    description: 'Measures write throughput for small objects (1KB each)',
    category: 'storage',
    estimatedDuration: 1000,

    async setup() {
      const storage = new InMemoryStorage();
      const objects: Array<[string, string]> = [];

      for (let i = 0; i < 1000; i++) {
        const hash = computeHash(`object-${i}`);
        const data = JSON.stringify({ id: i, data: 'x'.repeat(1024) });
        objects.push([hash, data]);
      }

      return { storage, objects };
    },

    async run(context) {
      for (const [hash, data] of context.objects) {
        await context.storage.put(hash, data);
      }
    },

    async teardown(context) {
      await context.storage.close();
    },

    expectations: {
      maxDuration: 500, // Should complete in <500ms
    },
  },

  {
    id: 'storage-read-1000',
    name: 'Storage: Read 1000 Objects',
    description: 'Measures read throughput',
    category: 'storage',
    estimatedDuration: 1000,

    async setup() {
      const storage = new InMemoryStorage();
      const hashes: string[] = [];

      // Pre-populate
      for (let i = 0; i < 1000; i++) {
        const hash = computeHash(`object-${i}`);
        await storage.put(hash, `data-${i}`);
        hashes.push(hash);
      }

      return { storage, hashes };
    },

    async run(context) {
      for (const hash of context.hashes) {
        await context.storage.get(hash);
      }
    },

    async teardown(context) {
      await context.storage.close();
    },

    expectations: {
      maxDuration: 300,
    },
  },

  {
    id: 'storage-batch-write-100',
    name: 'Storage: Batch Write 100 Objects',
    description: 'Measures batch write performance',
    category: 'storage',
    estimatedDuration: 500,

    async setup() {
      const storage = new InMemoryStorage();
      const entries: Array<[string, string]> = [];

      for (let i = 0; i < 100; i++) {
        const hash = computeHash(`batch-${i}`);
        entries.push([hash, `data-${i}`]);
      }

      return { storage, entries };
    },

    async run(context) {
      await context.storage.putBatch(context.entries);
    },

    async teardown(context) {
      await context.storage.close();
    },

    expectations: {
      maxDuration: 100,
    },
  },
];
```

### Merge Benchmarks

```typescript
// benchmarks/scenarios/merge.ts

export const mergeScenarios: BenchmarkScenario[] = [
  {
    id: 'merge-json-100-fields',
    name: 'Merge: JSON with 100 Fields',
    description: 'Field-level JSON merge with no conflicts',
    category: 'merge',
    estimatedDuration: 100,

    async setup() {
      const strategy = new JsonFieldMergeStrategy();
      
      const base: any = {};
      const ours: any = {};
      const theirs: any = {};

      for (let i = 0; i < 100; i++) {
        base[`field${i}`] = `value${i}`;
        ours[`field${i}`] = i % 2 === 0 ? `modified-ours-${i}` : `value${i}`;
        theirs[`field${i}`] = i % 2 === 1 ? `modified-theirs-${i}` : `value${i}`;
      }

      return {
        strategy,
        base: JSON.stringify(base),
        ours: JSON.stringify(ours),
        theirs: JSON.stringify(theirs),
      };
    },

    async run(context) {
      context.strategy.merge(context.base, context.ours, context.theirs, 'test.json');
    },

    async teardown() {},

    expectations: {
      maxDuration: 50,
    },
  },

  {
    id: 'merge-text-500-lines',
    name: 'Merge: Text File 500 Lines',
    description: 'Line-based text merge with interleaved changes',
    category: 'merge',
    estimatedDuration: 100,

    async setup() {
      const strategy = new LineBasedMergeStrategy();
      
      const base = Array.from({ length: 500 }, (_, i) => `line ${i}`).join('\n');
      const ours = Array.from({ length: 500 }, (_, i) => 
        i % 4 === 0 ? `modified-ours ${i}` : `line ${i}`
      ).join('\n');
      const theirs = Array.from({ length: 500 }, (_, i) => 
        i % 4 === 2 ? `modified-theirs ${i}` : `line ${i}`
      ).join('\n');

      return { strategy, base, ours, theirs };
    },

    async run(context) {
      context.strategy.merge(context.base, context.ours, context.theirs, 'test.txt');
    },

    async teardown() {},

    expectations: {
      maxDuration: 50,
    },
  },
];
```

### API Benchmarks

```typescript
// benchmarks/scenarios/api.ts

export const apiScenarios: BenchmarkScenario[] = [
  {
    id: 'api-commit-100-files',
    name: 'API: Commit with 100 Files',
    description: 'Create a commit with 100 modified files',
    category: 'api',
    estimatedDuration: 2000,

    async setup() {
      const storage = new InMemoryStorage();
      const repo = await Repository.init('bench-repo', { storage });

      // Initial commit
      await repo.writeFile('base.txt', 'base');
      await repo.commit('Initial');

      return { repo, storage };
    },

    async run(context) {
      // Modify 100 files
      for (let i = 0; i < 100; i++) {
        await context.repo.writeFile(`file${i}.txt`, `content ${i}`);
      }

      // Commit
      await context.repo.commit('Add 100 files');
    },

    async teardown(context) {
      await context.repo.close();
    },

    expectations: {
      maxDuration: 2000,
    },
  },

  {
    id: 'api-merge-50-files',
    name: 'API: Merge 50 File Changes',
    description: 'Merge two branches with 50 file changes each',
    category: 'api',
    estimatedDuration: 3000,

    async setup() {
      const storage = new InMemoryStorage();
      const repo = await Repository.init('bench-repo', { storage });

      // Common base
      for (let i = 0; i < 100; i++) {
        await repo.writeFile(`file${i}.txt`, `base ${i}`);
      }
      await repo.commit('Base commit');

      // Branch 1: Modify first 50 files
      await repo.createBranch('branch1');
      for (let i = 0; i < 50; i++) {
        await repo.writeFile(`file${i}.txt`, `branch1 ${i}`);
      }
      await repo.commit('Branch 1 changes');

      // Branch 2: Modify last 50 files
      await repo.checkout('main');
      await repo.createBranch('branch2');
      for (let i = 50; i < 100; i++) {
        await repo.writeFile(`file${i}.txt`, `branch2 ${i}`);
      }
      await repo.commit('Branch 2 changes');

      return { repo };
    },

    async run(context) {
      await context.repo.checkout('branch1');
      await context.repo.merge('branch2');
    },

    async teardown(context) {
      await context.repo.close();
    },

    expectations: {
      maxDuration: 3000,
    },
  },

  {
    id: 'api-log-1000-commits',
    name: 'API: Log 1000 Commits',
    description: 'Retrieve commit history of 1000 commits',
    category: 'api',
    estimatedDuration: 1000,

    async setup() {
      const storage = new InMemoryStorage();
      const repo = await Repository.init('bench-repo', { storage });

      // Create 1000 commits
      for (let i = 0; i < 1000; i++) {
        await repo.writeFile('counter.txt', `${i}`);
        await repo.commit(`Commit ${i}`);
      }

      return { repo };
    },

    async run(context) {
      await context.repo.log(undefined, 1000);
    },

    async teardown(context) {
      await context.repo.close();
    },

    expectations: {
      maxDuration: 500,
    },
  },
];
```

## Running Benchmarks

### CLI Tool

```typescript
// benchmarks/cli.ts

import { BenchmarkRunner, BenchmarkReporter } from './runner';
import { storageScenarios, mergeScenarios, apiScenarios } from './scenarios';

async function main() {
  const runner = new BenchmarkRunner();

  // Register all scenarios
  runner.registerAll([
    ...storageScenarios,
    ...mergeScenarios,
    ...apiScenarios,
  ]);

  // Run benchmarks
  console.log('Starting benchmarks...\n');
  const results = await runner.runAll(3); // 3 samples each

  // Print results
  BenchmarkReporter.printConsole(results);

  // Save results
  await BenchmarkReporter.saveToFile(results, 'benchmark-results.json', 'json');
  await BenchmarkReporter.saveToFile(results, 'benchmark-results.md', 'md');

  // Exit with error if any failed
  const failed = results.filter(r => !r.passed).length;
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(console.error);
```

### Package Scripts

```json
{
  "scripts": {
    "bench": "tsx benchmarks/cli.ts",
    "bench:storage": "tsx benchmarks/cli.ts --category=storage",
    "bench:merge": "tsx benchmarks/cli.ts --category=merge",
    "bench:api": "tsx benchmarks/cli.ts --category=api",
    "bench:watch": "tsx watch benchmarks/cli.ts"
  }
}
```

## Baseline Performance Targets

Based on POC findings:

| Operation | Target | Rationale |
|-----------|--------|-----------|
| Blob create | <1ms | Hashing + freeze |
| Tree create (100 entries) | <5ms | Sorting + freeze |
| Commit create | <1ms | Minimal computation |
| Storage put | <10ms | In-memory or IndexedDB |
| Storage get | <5ms | Lookup overhead |
| Merge (JSON 100 fields) | <50ms | Field-level comparison |
| Merge (text 500 lines) | <50ms | Line-based diff |
| Full commit (100 files) | <2s | End-to-end workflow |
| Branch/checkout | <200ms | Tree traversal |
| Log (100 commits) | <50ms | History traversal |

## Trend Tracking

### Historical Results Storage

```typescript
// benchmarks/history.ts

export interface BenchmarkHistory {
  results: Array<{
    timestamp: number;
    commit?: string; // Git commit hash if available
    results: BenchmarkResult[];
  }>;
}

export class BenchmarkHistory {
  private static HISTORY_FILE = 'benchmark-history.json';

  static async load(): Promise<BenchmarkHistory> {
    const fs = await import('fs/promises');
    
    try {
      const data = await fs.readFile(this.HISTORY_FILE, 'utf8');
      return JSON.parse(data);
    } catch {
      return { results: [] };
    }
  }

  static async save(history: BenchmarkHistory): Promise<void> {
    const fs = await import('fs/promises');
    await fs.writeFile(this.HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
  }

  static async append(results: BenchmarkResult[]): Promise<void> {
    const history = await this.load();
    
    history.results.push({
      timestamp: Date.now(),
      results,
    });

    // Keep last 100 runs
    if (history.results.length > 100) {
      history.results = history.results.slice(-100);
    }

    await this.save(history);
  }

  static async detectRegressions(current: BenchmarkResult[]): Promise<string[]> {
    const history = await this.load();
    if (history.results.length === 0) return [];

    const previous = history.results[history.results.length - 1].results;
    const regressions: string[] = [];

    for (const currentResult of current) {
      const previousResult = previous.find(r => r.scenario === currentResult.scenario);
      if (!previousResult) continue;

      // Check for >20% slowdown
      const slowdownFactor = currentResult.duration / previousResult.duration;
      if (slowdownFactor > 1.2) {
        regressions.push(
          `${currentResult.scenario}: ${previousResult.duration.toFixed(2)}ms → ${currentResult.duration.toFixed(2)}ms (${((slowdownFactor - 1) * 100).toFixed(1)}% slower)`
        );
      }
    }

    return regressions;
  }
}
```

## CI Integration

```yaml
# .github/workflows/benchmark.yml
name: Performance Benchmarks

on:
  push:
    branches: [main]
  pull_request:

jobs:
  benchmark:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v3
      
      - uses: actions/setup-node@v3
        with:
          node-version: '18'

      - run: npm install
      
      - name: Run benchmarks
        run: npm run bench
      
      - name: Upload results
        uses: actions/upload-artifact@v3
        with:
          name: benchmark-results
          path: |
            benchmark-results.json
            benchmark-results.md
      
      - name: Check for regressions
        run: |
          node -e "
            const fs = require('fs');
            const results = JSON.parse(fs.readFileSync('benchmark-results.json'));
            const failed = results.results.filter(r => !r.passed);
            if (failed.length > 0) {
              console.error('Performance regressions detected!');
              process.exit(1);
            }
          "
```

## Testing Strategy

- Benchmark scenarios themselves should be tested
- Verify scenario setup/teardown works correctly
- Test reporter output formats
- Validate regression detection logic

## Dependencies

```json
{
  "devDependencies": {
    "tsx": "^4.0.0"  // For running TypeScript benchmarks
  }
}
```

---

**Review Checklist**:
- [ ] Scenarios cover all major subsystems
- [ ] Expectations are realistic based on POC findings
- [ ] Reporter formats are useful
- [ ] Trend tracking detects regressions
- [ ] CI integration catches performance issues
- [ ] Benchmarks are reproducible and isolated

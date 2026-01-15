# Node.js TypeScript Example - Advanced Shader Pipeline

A production-quality TypeScript application demonstrating advanced Jigitty features including custom merge strategies, type safety, and comprehensive error handling.

## Overview

This example shows enterprise-grade usage of Jigitty with:
- Full TypeScript type safety
- Custom merge strategy for shader code
- Custom storage backend with caching
- Comprehensive error handling
- Production-ready code structure
- Advanced metadata tracking
- Performance monitoring

## Use Case: Production Shader Development Pipeline

A sophisticated shader development system with:
1. Type-safe API usage throughout
2. Custom merge strategy that understands GLSL syntax
3. Automatic shader validation after merges
4. Performance metrics tracked in metadata
5. Tagged releases for production deployment
6. Custom storage with in-memory caching

## Features

- ✅ Full TypeScript with strict typing
- ✅ Custom `ShaderMergeStrategy` for GLSL code
- ✅ Custom `CachedFilesystemStorage` backend
- ✅ Comprehensive error handling with custom error types
- ✅ Performance monitoring and metrics
- ✅ Production-quality code organization
- ✅ Advanced commit metadata schemas
- ✅ Automated shader validation
- ✅ Tagged releases

## File Structure

```
nodejs-ts/
├── package.json         # Node.js project with TypeScript
├── tsconfig.json        # TypeScript configuration
├── src/
│   ├── index.ts         # Main application
│   ├── custom-merge.ts  # Custom shader merge strategy
│   ├── custom-storage.ts # Custom cached storage backend
│   ├── shader-validator.ts # GLSL syntax validation
│   ├── types.ts         # Custom type definitions
│   └── utils.ts         # Utility functions
└── README.md            # This file
```

## How to Run

### Installation
```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run the demo
npm start

# Development mode with watch
npm run dev
```

### Development
```bash
# Type checking
npm run type-check

# Build
npm run build

# Clean build artifacts
npm run clean
```

## Key API Patterns Demonstrated

### 1. Type-Safe Repository Usage
```typescript
import { Repository, FilesystemStorage, MergeStrategyRegistry } from 'jigitty';
import type { CommitOptions, MergeOperationResult } from 'jigitty';

const repo: Repository = await Repository.init('./shader-pipeline', {
  storage: new CachedFilesystemStorage({
    repoPath: './shader-pipeline',
    cacheSize: 100
  }),
  author: {
    name: 'Shader Pipeline',
    email: 'pipeline@example.com',
    timestamp: Date.now()
  }
});
```

### 2. Custom Merge Strategy
```typescript
import { MergeStrategy, MergeContext, MergeResult } from 'jigitty';

class ShaderMergeStrategy implements MergeStrategy {
  readonly name = 'shader-glsl';
  readonly filePatterns = ['*.glsl', '*.frag', '*.vert'];

  async merge(context: MergeContext): Promise<MergeResult> {
    // Custom merge logic for GLSL code
    // - Preserve shader structure
    // - Merge uniform declarations
    // - Combine functions intelligently
    // - Validate syntax after merge
  }
}

// Register custom strategy
repo.mergeRegistry.register(new ShaderMergeStrategy());
repo.mergeRegistry.setDefault(new ShaderMergeStrategy());
```

### 3. Typed Metadata
```typescript
interface ShaderMetadata {
  prompt: string;
  model: string;
  temperature: number;
  generationTimeMs: number;
  validated: boolean;
  performance?: {
    renderTimeMs: number;
    gpuMemoryMB: number;
    fps: number;
  };
}

await repo.commit('Add advanced shader', {
  metadata: {
    prompt: 'Create volumetric lighting',
    model: 'gpt-4',
    temperature: 0.7,
    generationTimeMs: 3420,
    validated: true,
    performance: {
      renderTimeMs: 16.7,
      gpuMemoryMB: 128,
      fps: 60
    }
  } as ShaderMetadata
});
```

### 4. Custom Storage Backend
```typescript
import { StorageBackend, SHA256Hash } from 'jigitty';

class CachedFilesystemStorage implements StorageBackend {
  private cache: Map<SHA256Hash, string>;
  
  constructor(
    private readonly fs: FilesystemStorage,
    private readonly maxCacheSize: number = 1000
  ) {
    this.cache = new Map();
  }

  async get(hash: SHA256Hash): Promise<string | null> {
    // Check cache first
    if (this.cache.has(hash)) {
      return this.cache.get(hash)!;
    }
    
    // Fall back to filesystem
    const value = await this.fs.get(hash);
    
    if (value) {
      this.cache.set(hash, value);
      this.evictIfNeeded();
    }
    
    return value;
  }
  
  // ... implement other StorageBackend methods
}
```

### 5. Error Handling
```typescript
class ShaderValidationError extends Error {
  constructor(
    message: string,
    public readonly line: number,
    public readonly column: number
  ) {
    super(message);
    this.name = 'ShaderValidationError';
  }
}

try {
  const shader = generateShader(prompt);
  await validateShader(shader); // Throws ShaderValidationError
  await repo.writeFile('shaders/effect.glsl', shader);
  await repo.commit('Add validated shader');
} catch (error) {
  if (error instanceof ShaderValidationError) {
    console.error(`Shader error at line ${error.line}: ${error.message}`);
    // Handle validation failure
  } else {
    throw error;
  }
}
```

### 6. Advanced History Queries
```typescript
// Get commits with specific metadata
const commits = await repo.log();
const performantShaders = commits.filter(commit => {
  const metadata = commit.metadata as ShaderMetadata;
  return metadata.performance && metadata.performance.fps >= 60;
});

// Find commits by prompt
const sparkleCommits = commits.filter(commit => {
  const metadata = commit.metadata as ShaderMetadata;
  return metadata.prompt?.includes('sparkle');
});
```

## Production Features

### Shader Validation
```typescript
// Automatically validate shaders after merge
const mergeResult = await repo.merge('feature-branch');

if (mergeResult.success && mergeResult.commitHash) {
  const shader = await repo.readFile('shaders/effect.glsl');
  
  try {
    await validateShader(shader);
    console.log('✅ Merged shader is valid');
  } catch (error) {
    console.error('❌ Merged shader has syntax errors');
    // Rollback or fix
  }
}
```

### Performance Benchmarking
```typescript
interface BenchmarkResult {
  renderTimeMs: number;
  gpuMemoryMB: number;
  fps: number;
}

async function benchmarkShader(shaderPath: string): Promise<BenchmarkResult> {
  // Run shader through test renderer
  // Measure performance metrics
  // Return results
}

// Store in metadata
const benchmark = await benchmarkShader('shaders/effect.glsl');
await repo.commit('Optimized shader', {
  metadata: {
    // ... other metadata
    performance: benchmark
  }
});
```

### Tagged Releases
```typescript
// Tag production-ready versions
await repo.createTag('v1.0.0');
await repo.createTag('production-2024-01');

// List all releases
const tags = await repo.listTags();
console.log('Releases:', tags);

// Checkout a specific release
await repo.checkout('v1.0.0');
```

## TypeScript Configuration

The example uses strict TypeScript settings:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ES2020",
    "moduleResolution": "node",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "outDir": "./dist",
    "rootDir": "./src"
  }
}
```

## API Design Notes

### What Works Well
- TypeScript types make the API self-documenting
- Custom merge strategies are cleanly extensible
- Metadata typing is flexible but type-safe
- Storage backend interface is well-designed
- Error handling integrates naturally

### Potential Improvements
- Could provide generic types for metadata: `Commit<TMetadata>`
- MergeStrategy could have lifecycle hooks (pre-merge, post-merge)
- Storage backend could have batch operations interface
- Could add `repo.query()` for advanced commit searches
- Consider adding `repo.revert()` for undoing commits

## Architecture Highlights

### Separation of Concerns
```
┌─────────────────────────────────────┐
│   Application Layer (index.ts)      │
│   - Workflow orchestration           │
│   - User interaction                 │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   Domain Layer                       │
│   - Custom merge strategies          │
│   - Shader validation                │
│   - Performance benchmarking         │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   Jigitty API Layer                  │
│   - Repository operations            │
│   - Version control primitives       │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   Storage Layer                      │
│   - Custom cached storage            │
│   - Filesystem persistence           │
└─────────────────────────────────────┘
```

### Type Safety
- All Jigitty APIs are fully typed
- Custom types for domain models (ShaderMetadata, etc.)
- Discriminated unions for merge results
- Branded types for SHA256Hash prevents mixing strings

### Error Handling
- Custom error types for domain errors
- Try-catch blocks with specific error handling
- Graceful degradation when validation fails
- Clear error messages with context

## Real-World Production Checklist

When using this pattern in production:

- [ ] Add proper logging (Winston, Pino)
- [ ] Add monitoring and metrics (Prometheus)
- [ ] Add distributed tracing
- [ ] Implement retry logic for storage operations
- [ ] Add circuit breakers for AI API calls
- [ ] Implement rate limiting
- [ ] Add authentication/authorization if multi-user
- [ ] Set up CI/CD pipeline
- [ ] Add integration tests
- [ ] Document API with TSDoc
- [ ] Add health checks
- [ ] Implement graceful shutdown
- [ ] Add configuration management
- [ ] Set up error tracking (Sentry)
- [ ] Add performance profiling

## Notes

- **Strict TypeScript**: All code uses `strict: true` for maximum safety
- **ESM Modules**: Uses modern ES module syntax
- **Production Ready**: Includes patterns for real-world deployment
- **Extensible**: Easy to add new merge strategies, storage backends, validators
- **Well-Structured**: Clear separation of concerns and modular design

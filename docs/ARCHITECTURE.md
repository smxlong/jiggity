# Jigitty Production Architecture

**Version**: 1.0.0  
**Date**: January 15, 2026  
**Status**: Architecture Definition Phase

## Overview

Jigitty is a Git-inspired version control library for application data, implemented in TypeScript. It provides branching, merging, and history tracking for structured data and code resources managed by applications.

## Architectural Principles

1. **Clean Separation of Concerns**: Each subsystem has well-defined responsibilities with minimal coupling
2. **Interface Abstraction**: All cross-subsystem dependencies use interfaces, never concrete implementations
3. **Dependency Injection**: Dependencies are injected, enabling easy testing and alternative implementations
4. **Immutability**: All version-controlled data is immutable and content-addressed
5. **Extensibility**: New storage backends and merge algorithms can be added without modifying core code
6. **Test-Driven**: Every subsystem has comprehensive unit tests with >90% coverage target

## Subsystem Decomposition

### 1. **Core Data Model Subsystem**
**Purpose**: Defines the fundamental version control primitives (Commit, Tree, Blob)

**Responsibilities**:
- Content-addressed object model with SHA-256 hashing
- Immutable data structures with strict enforcement
- Object serialization/deserialization
- Type definitions for all primitives

**Dependencies**: None (pure data structures)

**Architecture Doc**: [ARCHITECTURE_CORE.md](./ARCHITECTURE_CORE.md)

### 2. **Storage Subsystem**
**Purpose**: Provides pluggable backends for persisting version-controlled objects

**Responsibilities**:
- Abstract storage interface (`StorageBackend`)
- Three concrete implementations: InMemory, IndexedDB, Filesystem
- Efficient object retrieval by content hash
- Batch operations and caching
- Storage backend selection and initialization

**Dependencies**: Core Data Model (for object types)

**Architecture Doc**: [ARCHITECTURE_STORAGE.md](./ARCHITECTURE_STORAGE.md)

### 3. **Merge Engine Subsystem**
**Purpose**: Handles three-way merging with multiple strategies

**Responsibilities**:
- Common ancestor finding
- Structural diffing (JSON, text, code)
- Merge strategy interface and registry
- Conflict detection and representation
- Line-based text merging (initial implementation)
- Strategy selection and customization API

**Dependencies**: Core Data Model, Storage (for retrieving objects)

**Architecture Doc**: [ARCHITECTURE_MERGE.md](./ARCHITECTURE_MERGE.md)

### 4. **Repository API Subsystem**
**Purpose**: High-level developer-facing API for version control operations

**Responsibilities**:
- Repository initialization and configuration
- Branch and tag management (refs)
- Commit creation with automatic staging
- Working directory abstraction
- Checkout and merge operations
- History traversal

**Dependencies**: Core Data Model, Storage, Merge Engine

**Architecture Doc**: [ARCHITECTURE_API.md](./ARCHITECTURE_API.md)

### 5. **Performance Benchmarking Subsystem**
**Purpose**: Measures and reports performance characteristics

**Responsibilities**:
- Realistic use case scenario definitions
- Automated performance test execution
- Metrics collection (time, memory, operations/sec)
- Historical trend tracking
- Regression detection

**Dependencies**: All subsystems (test harness)

**Architecture Doc**: [ARCHITECTURE_BENCHMARKS.md](./ARCHITECTURE_BENCHMARKS.md)

## Dependency Graph

```
┌─────────────────────────────────────────────────────────────┐
│                    Repository API Subsystem                  │
│  (Repository, Refs, WorkingDirectory, Checkout, Merge)      │
└────────────────────┬─────────────────┬──────────────────────┘
                     │                 │
                     │                 │
         ┌───────────▼─────┐     ┌────▼──────────────┐
         │  Merge Engine   │     │  Storage          │
         │  Subsystem      │     │  Subsystem        │
         │  (Strategies,   │────▶│  (InMemory,       │
         │   Conflicts)    │     │   IndexedDB,      │
         └─────────────────┘     │   Filesystem)     │
                  │              └────┬──────────────┘
                  │                   │
                  │                   │
                  └────────┬──────────┘
                           │
                ┌──────────▼────────────┐
                │  Core Data Model      │
                │  (Commit, Tree, Blob) │
                └───────────────────────┘

Performance Benchmarking Subsystem (observes all)
```

## Data Flow

### Typical Commit Flow
1. User modifies files via `WorkingDirectory.writeFile()`
2. Files are automatically staged (no explicit `add` needed)
3. User calls `repo.commit(message)` → Repository API
4. Repository API:
   - Creates Blob objects for staged content → Core Data Model
   - Builds Tree structure → Core Data Model
   - Creates Commit object referencing tree and parents → Core Data Model
   - Updates HEAD ref → Refs management
5. All objects persisted via Storage Backend

### Typical Merge Flow
1. User calls `repo.merge(branchName)`
2. Repository API:
   - Resolves branch ref to commit hash → Refs
   - Finds common ancestor → Merge Engine
   - Retrieves trees for base, ours, theirs → Storage
3. Merge Engine:
   - Computes structural diff → Diff algorithm
   - Applies merge strategy → Strategy registry
   - Detects conflicts → Conflict detector
   - Returns merged tree or conflict list
4. Repository API:
   - On success: Creates merge commit, updates HEAD
   - On conflict: Returns conflicts to user for resolution

## Technology Stack

- **Language**: TypeScript 5.x (strict mode)
- **Runtime**: Node.js 18+ and modern browsers (ES2020+)
- **Testing**: Jest 29.x
- **Build**: TypeScript compiler (tsc)
- **Package Manager**: npm
- **Module Format**: ESM primary, CJS compatible

## Project Structure

```
/home/scott/src/smxlong/jigitty/
├── docs/                         # Architecture documentation
│   ├── ARCHITECTURE.md          # This file
│   ├── ARCHITECTURE_CORE.md     # Core data model subsystem
│   ├── ARCHITECTURE_STORAGE.md  # Storage subsystem
│   ├── ARCHITECTURE_MERGE.md    # Merge engine subsystem
│   ├── ARCHITECTURE_API.md      # Repository API subsystem
│   └── ARCHITECTURE_BENCHMARKS.md
├── src/
│   ├── core/                    # Core Data Model subsystem
│   │   ├── blob.ts
│   │   ├── tree.ts
│   │   ├── commit.ts
│   │   └── index.ts
│   ├── storage/                 # Storage subsystem
│   │   ├── backend.ts           # Abstract interface
│   │   ├── memory.ts            # In-memory implementation
│   │   ├── indexeddb.ts         # Browser persistent storage
│   │   ├── filesystem.ts        # Node.js file-based storage
│   │   └── index.ts
│   ├── merge/                   # Merge Engine subsystem
│   │   ├── types.ts             # Conflict, diff types
│   │   ├── ancestor.ts          # Common ancestor finding
│   │   ├── diff.ts              # Structural diffing
│   │   ├── strategy.ts          # Strategy interface and registry
│   │   ├── strategies/
│   │   │   ├── line-based.ts    # Line-based text merging
│   │   │   └── json-field.ts    # Field-level JSON merging
│   │   └── index.ts
│   ├── api/                     # Repository API subsystem
│   │   ├── repository.ts        # Main entry point
│   │   ├── refs.ts              # Branch/tag management
│   │   ├── working-directory.ts # File operations
│   │   └── index.ts
│   └── index.ts                 # Public API exports
├── tests/
│   ├── core/                    # Core subsystem tests
│   ├── storage/                 # Storage subsystem tests
│   ├── merge/                   # Merge subsystem tests
│   ├── api/                     # API subsystem tests
│   └── integration/             # Cross-subsystem tests
├── benchmarks/
│   ├── scenarios/               # Realistic use case definitions
│   ├── runner.ts                # Benchmark execution harness
│   └── report.ts                # Results formatting
├── poc/                         # POC code (keep until production validated)
└── package.json
```

## Testing Strategy

### Unit Testing
- **Per-Subsystem Isolation**: Each subsystem has its own test directory
- **Mock Dependencies**: Use Jest mocks for cross-subsystem dependencies
- **Coverage Target**: >90% line coverage per subsystem
- **Fast Execution**: Unit tests complete in <5 seconds

### Integration Testing
- **Cross-Subsystem**: Tests that exercise multiple subsystems together
- **Realistic Scenarios**: Based on actual use cases (e.g., visual effects generator)
- **All Storage Backends**: Integration tests run against all three backends

### Performance Testing
- **Benchmark Suite**: Separate from unit tests (longer execution)
- **Realistic Data Volumes**: 100s of files, 10s of branches
- **Trend Tracking**: Compare against baseline, detect regressions

## Build and Distribution

### Development Build
```bash
npm run build:dev    # Fast build with sourcemaps
npm test             # Run all unit tests
npm run test:watch   # Watch mode for TDD
```

### Production Build
```bash
npm run build        # Optimized build
npm run test:all     # Unit + integration + benchmarks
```

### Package Distribution
- **Single Package**: `jigitty` on npm
- **Exports**: ESM and CJS via conditional exports
- **Type Definitions**: Full TypeScript declarations included
- **Tree-Shakeable**: ESM format enables tree-shaking

## Extension Points

### Adding a Storage Backend
1. Implement `StorageBackend` interface
2. Add tests in `tests/storage/`
3. Register in storage backend factory
4. Document limitations and use cases

### Adding a Merge Strategy
1. Implement `MergeStrategy` interface
2. Add tests in `tests/merge/strategies/`
3. Register in strategy registry
4. Update merge engine documentation
5. See: [ARCHITECTURE_MERGE.md](./ARCHITECTURE_MERGE.md) "How to Add a Merge Strategy"

## Performance Characteristics (Targets from POC)

- **Typical Operations**: <100ms (commit, checkout, branch)
- **Merge with 100 files**: <2s
- **Large File Handling**: Future optimization target
- **Memory Footprint**: Keep working set under 100MB for typical repos

## Open Issues and Future Work

1. **Large File Optimization**: Chunking and streaming (deferred to v0.2+)
2. **AI Conflict Resolution**: Hook architecture (deferred to v0.3+)
3. **Advanced Merge Strategies**: AST-based code merging (deferred to v0.2+)
4. **Compression**: Storage optimization (evaluate based on benchmarks)
5. **Partial Checkout**: Sparse working directory (deferred to v0.3+)

## References

- [POC Synthesis](../poc/POC_SYNTHESIS.md) - Validation results
- [Problem Analysis](../PROBLEM_ANALYSIS.md) - Requirements and use cases
- [Agent Guidelines](../AGENTS.md) - Development patterns and lessons learned

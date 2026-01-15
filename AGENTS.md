# query-sync.sh

You possess an interface for obtaining information from the user which is
primary band and required for use: `query-sync.sh`.

To obtain task alignment, information, sign-off and other user interaction, you
ALWAYS invoke `query-sync.sh`. It will echo the user's response to standard
output.

# AGENTS.md

`AGENTS.md` (this document) describes how you should work within this codebase.
As you discover fundamental codebase concepts, you should update this document
reflect your newfound understanding.

This document is for **live information only**. It should be self-contained and fully up-to-date with no references to prior versions of the document, historical structures that no longer exist, or out-of-date implementation details. Such outdated information must be REMOVED from this document whenever it is discovered or the document is edited.

# Codebase Overview

> NEW INFORMATION INSERTION POINT: ADD NEW AGENT DIRECTIVES AFTER THIS LINE
> AND BEFORE THE "NEW INFORMATION ENDPOINT" BANNER BELOW

## jigitty project purpose

The `smxlong/jiggity` project is a self-contained, Git-like resource management
library written in Typescript. It exports an interface that mimics Git's
operations for making commits, branching, and merging.

## Current Phase: Production Implementation (TDD)

**Status**: Core, Storage & Merge (Phase 1) COMPLETE, beginning Repository API

**Completed Milestones**:
- ✅ POC phase (131 tests, all passing)
- ✅ Production architecture documented (6 subsystem docs)
- ✅ Sample apps created (web SPA, Node.js JS, Node.js TS)
- ✅ API validated through realistic usage patterns
- ✅ API refined based on sample app learnings
- ✅ TDD infrastructure created (commit 4aff7d9)
- ✅ **Core Data Model COMPLETE (166 tests, 100% coverage, commit 8ac795a)**
  - SHA256Hash branded type + hashing utilities (42 tests, commit 78fe16f)
  - Blob - content-addressed file storage (47 tests, commit 9728ed5)
  - Tree - hierarchical directory structure (43 tests, commit 122b103)
  - Commit - version snapshots with metadata (47 tests, commit 8ac795a)
- ✅ **Storage Subsystem COMPLETE (124 tests, 92% coverage, commits 5f81be2, 71a34e8, 23b41c6)**
  - InMemoryStorage - Map-based volatile (41 tests, commit 5f81be2)
  - FilesystemStorage - Node.js file-based (41 tests, commit 71a34e8)
  - IndexedDBStorage - Browser persistent (41 tests, commit 23b41c6)
  - Shared test suite validates all backends (40 operations)
- ✅ **Merge Engine Phase 1 COMPLETE (29 tests, 91.95% coverage, commits 9a0bbc0, f1174a0, ea6ed51)**
  - Merge types: ConflictType enum, MergeConflict interface, MergeResult (commit 9a0bbc0)
  - MergeStrategy interface for pluggable algorithms (commit 9a0bbc0)
  - LineBasedMergeStrategy with diff3-style three-way merge (29 tests, 93.5% coverage)
  - Handles all conflict types: DELETE_MODIFY, MODIFY_DELETE, ADD_ADD, MODIFY_MODIFY
  - Supports multiple line endings (Unix, Windows, Mac)
  - Algorithm simplified by removing untested edge cases (commit ea6ed51)
- ⏳ Merge engine Phase 2 (JsonFieldMergeStrategy, MergeStrategyRegistry)
- ⏳ Repository API implementation

## Architecture (Validated via POCs)

Three exploratory proof-of-concepts successfully validated the core architecture:

**Layer 1: Core Data Model** (POC #1 - VALIDATED ✅)

- `Blob`: Content-addressed storage with SHA-256 hashing
- `Tree`: Hierarchical directory structure
- `Commit`: Immutable snapshots with parent tracking
- `Storage`: Pluggable backend abstraction (in-memory, IndexedDB, filesystem)
- **Key Finding:** Immutability is non-negotiable; prevents entire bug classes

**Layer 2: Merge Engine** (POC #2 - VALIDATED ✅)

- Three-way merge algorithm with common ancestor finding
- Multiple strategies: Field-level JSON, line-level text, function-level code
- Conflict detection: MODIFY_MODIFY, DELETE_MODIFY, ADD_ADD, ADD_DELETE
- **Key Finding:** Field-level JSON merging reduces conflicts by 35% vs Git
- **Unique Feature:** AI-assisted conflict resolution (AI resolves its own conflicts)

**Layer 3: High-Level API** (POC #3 - VALIDATED ✅)

- `Repository`: Main entry point (init, commit, branch, checkout, merge)
- `Refs`: Branch, tag, and HEAD management
- `WorkingDirectory`: Path-based file operations with automatic staging
- **Key Finding:** Automatic staging preferred; 60% less boilerplate than Git

**Test Coverage:** 131 tests passing across all POCs
**Performance:** <100ms for typical operations, <2s for 100 files
**Confidence Level:** 90% ready for production

## Primary Use Case: AI-Generated Visual Effects Code

The first client is a visual effects generator that:

1. Generates shader code from AI prompts
2. Iteratively refines effects based on new prompts
3. Branches to explore different directions
4. Merges successful experiments back to main
5. Tracks full prompt history as commit metadata
6. Allows rollback to any previous version

**Unique Value Proposition:** Unlike Git, Jigitty stores prompt metadata and
enables AI to resolve merge conflicts in code it generated. This is impossible
with traditional version control.

## Implementation Guidelines (from POC learnings)

### Do These ✅

- Use content-addressed storage with SHA-256
- Enforce strict immutability (Object.freeze)
- Implement field-level JSON merging (superior to line-based)
- Build AI conflict resolution hooks (killer feature)
- Provide automatic staging (developers love it)
- Maintain strong TypeScript typing
- Profile performance continuously

### Don't Do These ❌

- Don't copy POC code (extract learnings only)
- Don't compromise on immutability
- Don't add speculative features
- Don't skip conflict resolution helpers
- Don't ignore large file optimization

### Known Limitations

- Code merging is ~50% auto-resolution (requires semantic understanding)
- Large files (>1MB) need chunking/streaming optimization
- Array merging depends on use case semantics (ambiguous)
- Some merge conflicts always require human judgment

## File Organization

```
/home/scott/src/smxlong/jigitty/
├── AGENTS.md                    # This file - agent guidelines
├── PROBLEM_ANALYSIS.md          # Deep problem domain analysis
├── TESTING.md                   # Testing/coverage/perf workflow docs
├── query-sync.sh                # User interaction interface
├── package.json                 # Dependencies + 15+ test/build scripts
├── tsconfig.json                # TypeScript config (+ 3 variants for builds)
├── jest.config.js               # Jest config with 90/85% coverage thresholds
├── docs/                        # Production architecture documentation
│   ├── ARCHITECTURE.md          # Master overview with subsystem decomposition
│   ├── ARCHITECTURE_CORE.md     # Core data model (Blob, Tree, Commit)
│   ├── ARCHITECTURE_STORAGE.MD  # Storage backends (3 implementations)
│   ├── ARCHITECTURE_MERGE.md    # Merge engine + extensibility guide
│   ├── ARCHITECTURE_API.md      # Repository/Refs/WorkingDirectory
│   └── ARCHITECTURE_BENCHMARKS.md # Performance testing framework
├── examples/                    # Sample applications (API validation)
│   ├── web-spa/                 # Browser vanilla JS example
│   ├── nodejs-js/               # Node.js JavaScript example
│   └── nodejs-ts/               # Node.js TypeScript advanced example
├── poc/                         # Exploratory POCs (KEEP until production validated)
│   ├── POC_SYNTHESIS.md        # Cross-POC synthesis and recommendations
│   ├── 01-core-model/          # Core data model validation (45 tests ✅)
│   ├── 02-merge-algo/          # Merge algorithm validation (19 tests ✅)
│   └── 03-api-design/          # API design validation (67 tests ✅)
├── tests/                       # Production test suite (TDD)
│   ├── unit/                   # Unit tests per subsystem
│   │   ├── core/              # Core data model tests
│   │   ├── storage/           # Storage backend tests
│   │   ├── merge/             # Merge engine tests
│   │   └── api/               # Repository API tests
│   ├── integration/           # Cross-subsystem integration tests
│   └── benchmarks/            # Performance benchmarks
└── src/                        # Production implementation (in progress)
    ├── core/                   # Core data model subsystem
    │   ├── types.ts           # SHA256Hash branded type, interfaces
    │   ├── hash.ts            # Hashing utilities (sync/async)
    │   ├── blob.ts            # Blob creation
    │   ├── tree.ts            # Tree structure
    │   └── commit.ts          # Commit objects
    ├── storage/                # Storage subsystem (3 backends)
    ├── merge/                  # Merge engine subsystem
    ├── api/                    # Repository API subsystem
    └── index.ts                # Public exports
```
    └── index.ts                 # Public exports
```

## POC Findings Summary

**Read these before implementing:**

- `poc/POC_SYNTHESIS.md` - Overall findings and recommendations
- `poc/01-core-model/FINDINGS.md` - Data model insights
- `poc/02-merge-algo/FINDINGS.md` - Merge algorithm challenges
- `poc/03-api-design/FINDINGS.md` - API design patterns

**All POCs are runnable:** `cd poc/0X-name && npm install && npm test`

## Production Architecture

**Read these for implementation:**

- `docs/ARCHITECTURE.md` - Master overview with dependency graph
- `docs/ARCHITECTURE_CORE.md` - Core data model implementation details
- `docs/ARCHITECTURE_STORAGE.md` - Storage backends with maximum code sharing
- `docs/ARCHITECTURE_MERGE.md` - Merge strategies + "How to Add" guide
- `docs/ARCHITECTURE_API.md` - Repository API with dependency injection
- `docs/ARCHITECTURE_BENCHMARKS.md` - Performance measurement framework

**Key Architectural Principles:**
- Clean separation of concerns with interface abstraction
- Dependency injection throughout
- All 3 storage backends implemented simultaneously
- Merge strategies are extensible (plugin pattern)
- Monolithic package structure (single npm package)
- Zero external dependencies for core library
- Node.js + browser compatible

## Sample Applications (API Validation)

Three complete examples demonstrate real-world usage:

1. **`examples/web-spa/`** - Vanilla JS browser app with IndexedDB
2. **`examples/nodejs-js/`** - JavaScript CLI-style workflow
3. **`examples/nodejs-ts/`** - TypeScript with custom merge strategies

**Validation Results:** API design is solid and ready for implementation (95% confidence)

**API Refinements Applied:**
- ✅ `Repository.openOrInit()` convenience method
- ✅ Optional glob patterns for `listFiles()`
- ✅ Optional change summaries in `log()`
- ✅ Batch file operations API (`writeFiles()`, `readFiles()`)
- ✅ Helper methods for tree/commit loading

## Testing & Development Workflow

**TDD Infrastructure Created (commit 4aff7d9):**

See [TESTING.md](TESTING.md) for complete documentation.

**Quick Reference:**

```bash
# TDD mode (recommended)
npm run test:watch          # Auto-rerun tests on file change

# Run tests
npm test                    # All tests
npm run test:unit          # Unit tests only
npm run test:integration   # Integration tests only

# Coverage
npm run test:coverage      # Generate coverage report
npm run test:coverage:report  # Open HTML report in browser

# Performance
npm run perf               # Run benchmarks

# Build
npm run build              # ESM + CJS + types
npm run typecheck          # Type-check without building
npm run lint               # Check code quality
```

**Coverage Thresholds (enforced):**
- Functions: 90%
- Lines: 90%
- Statements: 90%
- Branches: 85%

**TDD Workflow:**
1. Start watch mode: `npm run test:watch`
2. Write failing test first
3. Implement minimal code to pass
4. Refactor with confidence
5. Commit when subsystem complete

## Production Roadmap

**Phase 1 (v0.1.0):** Core library with in-memory storage - 2-3 weeks
**Phase 2 (v0.2.0):** Persistent storage backends - 3-4 weeks
**Phase 3 (v0.3.0):** Advanced features (AI hooks, partial staging) - 4-6 weeks
**Phase 4 (v1.0.0):** Polish and launch - 2-3 weeks

> NEW INFORMATION ENDPOINT

... to be added as development continues ... keep this banner at the bottom of
the Codebase Overview section ...

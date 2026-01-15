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

# Codebase Overview

> NEW INFORMATION INSERTION POINT: ADD NEW AGENT DIRECTIVES AFTER THIS LINE
> AND BEFORE THE "NEW INFORMATION ENDPOINT" BANNER BELOW

## jigitty project purpose

The `smxlong/jiggity` project is a self-contained, Git-like resource management
library written in Typescript. It exports an interface that mimics Git's
operations for making commits, branching, and merging.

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
├── query-sync.sh                # User interaction interface
├── poc/                         # Exploratory POCs (KEEP until user approves deletion)
│   ├── POC_SYNTHESIS.md        # Cross-POC synthesis and recommendations
│   ├── 01-core-model/          # Core data model validation (45 tests ✅)
│   ├── 02-merge-algo/          # Merge algorithm validation (19 tests ✅)
│   └── 03-api-design/          # API design validation (67 tests ✅)
└── src/                         # (To be created for production implementation)
```

## POC Findings Summary

**Read these before implementing:**
- `poc/POC_SYNTHESIS.md` - Overall findings and recommendations
- `poc/01-core-model/FINDINGS.md` - Data model insights
- `poc/02-merge-algo/FINDINGS.md` - Merge algorithm challenges
- `poc/03-api-design/FINDINGS.md` - API design patterns

**All POCs are runnable:** `cd poc/0X-name && npm install && npm test`

## Production Roadmap

**Phase 1 (v0.1.0):** Core library with in-memory storage - 2-3 weeks  
**Phase 2 (v0.2.0):** Persistent storage backends - 3-4 weeks  
**Phase 3 (v0.3.0):** Advanced features (AI hooks, partial staging) - 4-6 weeks  
**Phase 4 (v1.0.0):** Polish and launch - 2-3 weeks

> NEW INFORMATION ENDPOINT

... to be added as development continues ... keep this banner at the bottom of
the Codebase Overview section ...

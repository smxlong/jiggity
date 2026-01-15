# Jigitty POCs - Exploratory Proof-of-Concepts

This directory contains exploratory, throwaway proof-of-concepts for the Jigitty library. Each POC focuses on validating a specific aspect of the architecture and discovering implementation challenges.

## Purpose

These POCs are **exploratory and throwaway**. The value is in the learnings documented in FINDINGS.md files, not the code itself. Production implementation will extract principles and rewrite from scratch.

## POC Organization

### ✅ POC #1: Core Data Model
**Location:** `01-core-model/`  
**Status:** COMPLETE  
**Focus:** Foundation data structures (Blob, Tree, Commit, Repository)

**What was validated:**
- ✅ Git-like data model works for application data
- ✅ Content-addressing provides deduplication
- ✅ Immutability prevents bugs
- ✅ Storage backend abstraction is clean
- ✅ Performance is acceptable

**Key deliverables:**
- Working TypeScript implementation (690 lines)
- 45 passing tests (100% coverage)
- Comprehensive FINDINGS.md (8,000 words)
- Performance benchmarks

**Read:** `01-core-model/FINDINGS.md` ⭐

---

### 🔄 POC #2: Merge Algorithms
**Location:** `02-merge-algorithms/` (TODO)  
**Status:** NOT STARTED  
**Focus:** Three-way merge, conflict detection, resolution strategies

**Goals:**
- Merge base computation (common ancestor)
- Three-way merge for tree structures
- Conflict detection (concurrent modifications)
- Resolution strategies (auto, manual, custom)
- AI-aware code merging (AST-based)

**Success criteria:**
- Can merge non-conflicting changes
- Detects conflicts accurately
- Provides resolution API
- Handles edge cases (file additions, deletions, moves)

---

### 🔄 POC #3: Storage Backends
**Location:** `03-storage-backends/` (TODO)  
**Status:** NOT STARTED  
**Focus:** Persistent storage, performance profiling

**Goals:**
- IndexedDB implementation (browser)
- Filesystem implementation (Node.js)
- Performance benchmarks (latency, throughput)
- Batch operations (putMany, getMany)
- Compression (delta encoding, pack files)

**Success criteria:**
- IndexedDB backend works in browser
- Filesystem backend works in Node.js
- Performance < 10ms per operation
- Handles quota limits gracefully
- Compression provides 50%+ savings

---

## POC Workflow

### For Each POC:

1. **Read Context**
   - Review PROBLEM_ANALYSIS.md
   - Understand project goals
   - Study previous POC findings

2. **Build POC**
   - Focus on specific aspect
   - Make opinionated decisions
   - Find implementation challenges
   - Write executable tests

3. **Document Learnings**
   - FINDINGS.md (comprehensive analysis)
   - SUMMARY.md (executive summary)
   - What works? What doesn't?
   - Recommendations for production

4. **Validate & Test**
   - All tests must pass
   - Performance benchmarks
   - Edge cases explored
   - Security considered

5. **Report & Move On**
   - Extract principles
   - Identify risks
   - Clear next steps
   - Don't polish - this is throwaway!

---

## Directory Structure

```
poc/
├── README.md                    ← This file
├── 01-core-model/               ✅ Complete
│   ├── src/                     TypeScript implementation
│   ├── tests/                   45 passing tests
│   ├── README.md                Quick start
│   ├── FINDINGS.md              ⭐ Key learnings
│   ├── SUMMARY.md               Executive summary
│   └── REPORT.md                Final report
│
├── 02-merge-algorithms/         🔄 TODO
│   ├── src/                     Merge implementation
│   ├── tests/                   Merge tests
│   ├── FINDINGS.md              Merge learnings
│   └── ...
│
└── 03-storage-backends/         🔄 TODO
    ├── src/                     Backend implementations
    ├── tests/                   Performance benchmarks
    ├── FINDINGS.md              Storage learnings
    └── ...
```

---

## Key Learnings So Far

### From POC #1 (Core Data Model)

**✅ What Works:**
- Content-addressing (deduplication is real)
- Immutability (prevents entire bug classes)
- TypeScript type safety
- Storage backend abstraction
- Performance (< 1ms for most ops)

**⚠️ What Needs Work:**
- Path-based API (too low-level currently)
- Merge algorithms (not implemented)
- Persistent storage (only memory)
- Compression (linear storage growth)

**🔥 Critical Insight:**
The core Git model (Blob/Tree/Commit) translates beautifully to TypeScript. The hard parts are:
1. Merge algorithms (POC #2)
2. Storage performance (POC #3)
3. Path-to-tree conversion (production)

---

## Running POCs

Each POC is self-contained with:
- `package.json` (dependencies)
- `npm install` (setup)
- `npm test` (run tests)
- `npm run build` (compile)

Example:
```bash
cd 01-core-model
npm install
npm test
```

---

## Documentation Standards

Each POC must include:

### README.md
- Quick start instructions
- What was built
- How to run
- Key features
- Example usage

### FINDINGS.md ⭐
- Comprehensive analysis
- Critical discoveries
- Design decisions & rationale
- Performance results
- Recommendations
- Lessons learned

### SUMMARY.md
- Executive summary
- Key takeaways
- Status & verdict
- Next steps

### REPORT.md
- Final report
- Complete details
- Test results
- Appendices

---

## Guidelines

### DO:
✅ Focus on learning, not perfection  
✅ Make opinionated decisions  
✅ Document discoveries thoroughly  
✅ Find the dragons (edge cases)  
✅ Write executable tests  
✅ Benchmark performance  
✅ Think about security  

### DON'T:
❌ Over-engineer  
❌ Polish unnecessarily  
❌ Skip documentation  
❌ Ignore edge cases  
❌ Make it production-ready  
❌ Spend time on UI/DX  

**Remember:** POC code is throwaway. The value is in the learnings.

---

## Progress Tracker

| POC | Focus | Status | Tests | Docs | Findings |
|-----|-------|--------|-------|------|----------|
| #1  | Core Model | ✅ Done | 45/45 | ✅ | 10 discoveries |
| #2  | Merge | 🔄 TODO | - | - | - |
| #3  | Storage | 🔄 TODO | - | - | - |

---

## Next Actions

1. ✅ **POC #1 Complete** - Core data model validated
2. ⏭️ **Start POC #2** - Merge algorithms (highest risk)
3. ⏭️ **Then POC #3** - Storage backends (performance validation)
4. ⏭️ **Design Production API** - Based on all POC learnings
5. ⏭️ **Build Alpha** - First real implementation

---

## Contact

For questions about POCs, see:
- `/PROBLEM_ANALYSIS.md` - Full project context
- `/AGENTS.md` - Agent instructions
- Individual POC README files

---

**Status:** POC #1 complete. POCs #2-3 ready to start.  
**Last Updated:** January 15, 2026

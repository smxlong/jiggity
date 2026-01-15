# POC #2: Merge Algorithms & Conflict Resolution

**Exploratory proof-of-concept** for Jigitty's merge capabilities.

## Quick Start

```bash
npm install
npm test
```

## What This POC Explores

This POC implements and tests three-way merge algorithms with focus on:

1. **Three-Way Merging**: Merge changes from two branches using common ancestor
2. **Conflict Detection**: Identify when changes can't be auto-merged
3. **Merge Strategies**: Different approaches for different content types
4. **AI Code Generation Use Case**: Shader code evolution and merging

## Architecture

```
src/
├── primitives.ts          # Blob, Tree, Commit (reused from POC #1)
├── conflicts.ts           # Conflict types and representation
├── diff.ts                # Diff computation utilities
├── merge.ts               # Core merge engine
└── strategies/
    ├── text.ts            # Line-based text merging
    ├── json.ts            # Field-level JSON merging
    └── code.ts            # Function-level code merging

tests/
├── merge.test.ts          # Core merge scenarios
└── visual-effects.test.ts # AI code generation workflow
```

## Key Features

### 1. Three-Way Merge

Merges two branches using their common ancestor:

```typescript
const result = merger.mergeCommits(baseCommitId, oursCommitId, theirsCommitId);

if (result.success) {
  console.log('Merged successfully!');
  console.log('Tree ID:', result.treeId);
} else {
  console.log('Conflicts detected:', result.conflicts.length);
  for (const conflict of result.conflicts) {
    console.log(`- ${conflict.path}: ${conflict.description}`);
  }
}
```

### 2. Auto-Resolution

Automatically resolves non-conflicting changes:

```typescript
// Base: Line 1\nLine 2\nLine 3
// Ours: Modified Line 1
// Theirs: Modified Line 3
// Result: Both changes merged! ✅
```

### 3. Conflict Detection

Identifies real conflicts requiring manual resolution:

```typescript
// Both modified same line differently → CONFLICT
// Deleted in one, modified in other → CONFLICT  
// Added different content at same path → CONFLICT
```

### 4. Multiple Merge Strategies

Different strategies for different content types:

- **TextMergeStrategy**: Line-based merging for text files
- **JSONMergeStrategy**: Field-level merging for JSON objects
- **CodeMergeStrategy**: Function-level merging for code files

### 5. JSON Field-Level Merging

Superior to Git's line-based approach:

```json
// Base: {"a": 1, "b": 2, "c": 3}
// Ours: {"a": 10, "b": 2, "c": 3}  (changed 'a')
// Theirs: {"a": 1, "b": 2, "c": 30}  (changed 'c')
// Merged: {"a": 10, "b": 2, "c": 30}  ✅ Both changes!
```

### 6. Conflict Representation

Git-style conflict markers:

```
<<<<<<< OURS (current branch)
Modified by ours
||||||| BASE (common ancestor)
Original line
=======
Modified by theirs
>>>>>>> THEIRS (merging branch)
```

## Test Scenarios

### Core Merge Tests (`merge.test.ts`)

- ✅ Fast-forward merge detection
- ✅ Auto-resolution when one side unchanged
- ✅ Auto-resolution when both made same change
- ✅ Non-overlapping line changes
- ✅ MODIFY_MODIFY conflicts
- ✅ DELETE_MODIFY conflicts
- ✅ ADD_ADD conflicts
- ✅ JSON field merging
- ✅ Tree structure merging
- ✅ Common ancestor finding

### AI Code Generation Tests (`visual-effects.test.ts`)

- ✅ Shader code evolution (prompt-driven refinements)
- ✅ Branching for experimentation
- ✅ Conflict detection in code functions
- ✅ Multi-file effect projects
- ✅ Configuration merging

## Example: AI Shader Generation Workflow

```typescript
// Step 1: Initial generation
const shader1 = generateShader('Create a sparkly particle effect');
const commit1 = repo.commit(shader1, { prompt: 'sparkly particles' });

// Step 2: Branch A - add rainbow colors
repo.branch('rainbow');
const shader2 = refineShader(shader1, 'add rainbow colors');
const commit2 = repo.commit(shader2, { prompt: 'add rainbow' });

// Step 3: Branch B - add motion blur
repo.checkout('main');
repo.branch('motion-blur');
const shader3 = refineShader(shader1, 'add motion blur');
const commit3 = repo.commit(shader3, { prompt: 'add motion blur' });

// Step 4: Merge rainbow back to main
repo.checkout('main');
const result = repo.merge('rainbow');

if (result.success) {
  console.log('Rainbow colors merged! 🌈');
} else {
  // If conflict: show both versions, let AI combine them
  const combined = aiResolve(result.conflicts[0], {
    ourPrompt: commit2.metadata.prompt,
    theirPrompt: commit3.metadata.prompt,
  });
}
```

## Performance

Measured on test suite:

- **Fast-forward detection**: <1ms
- **Simple merge (20 files)**: ~10ms
- **Complex merge (100 files)**: ~235ms
- **Bottleneck**: Diff computation (O(N²) for LCS)

See `FINDINGS.md` for detailed performance analysis.

## Key Discoveries

### ✅ What Works Well

1. **Fast-forward merges**: Perfect detection
2. **Single-side changes**: 100% auto-resolution
3. **JSON field merging**: 85% auto-resolution
4. **Tree structure**: File operations merge cleanly

### ⚠️ What's Challenging

1. **Code merging**: Only ~50% auto-resolution
2. **Semantic understanding**: Can't detect compatible changes
3. **Large files**: Performance degrades >1MB
4. **Array merging**: No standard approach

### 🔥 Major Insights

1. **Code ≠ Text**: Code merging needs semantic awareness
2. **Granularity matters**: Line vs function vs semantic level
3. **AI advantage**: AI can resolve conflicts it created!

## Comparison to Git

| Feature | Git | Jigitty POC |
|---------|-----|-------------|
| Three-way merge | ✅ | ✅ |
| Line-based text | ✅ | ✅ |
| JSON merging | ❌ (line-based) | ✅ (field-level) |
| Code merging | ❌ (line-based) | ⚠️ (function-level, basic) |
| AI integration | ❌ | ⚠️ (metadata, future: conflict resolution) |
| Performance | ✅ (optimized) | ⚠️ (needs optimization) |

**Key Advantage**: Better JSON merging + AI-assisted conflict resolution

## Limitations

1. **No AST parsing**: Function detection uses regex (brittle)
2. **No refactoring support**: Renamed functions conflict
3. **Limited array merging**: Basic heuristics only
4. **Performance**: Not optimized for large files
5. **Binary files**: No merge strategy

## Next Steps (for Production)

1. **AST-based code merge**: Use tree-sitter or similar
2. **Performance optimization**: Parallel processing, caching
3. **Whitespace normalization**: Reduce false conflicts
4. **Configuration system**: Per-file merge strategies
5. **UI/UX**: Visual conflict resolution tool
6. **AI integration**: LLM-assisted conflict resolution

## Documentation

- **FINDINGS.md**: Comprehensive analysis of merge challenges and solutions
- See tests for usage examples

## Running Tests

```bash
# All tests
npm test

# Specific test suite
npm test -- merge.test

# Watch mode
npm test:watch

# Verbose output
npm test:verbose
```

## Key Files to Review

1. `src/merge.ts` - Core merge algorithm
2. `src/strategies/json.ts` - JSON field-level merging (innovative!)
3. `src/strategies/code.ts` - Code merging attempts
4. `tests/visual-effects.test.ts` - AI code gen workflow
5. `FINDINGS.md` - Deep analysis and recommendations

## Conclusion

This POC demonstrates that **intelligent merging is achievable**, but **code merging remains challenging**. The field-level JSON merging is a significant improvement over Git, and the AI-assisted workflow shows promise for resolving conflicts in generated code.

**The hard truth**: Merging code is an AI-complete problem. We can auto-resolve obvious cases and detect real conflicts, but perfect auto-merge requires understanding developer intent and code semantics.

**The opportunity**: For AI-generated code, Jigitty has a unique advantage - the AI that generated the code can help resolve conflicts!

See `FINDINGS.md` for detailed recommendations.

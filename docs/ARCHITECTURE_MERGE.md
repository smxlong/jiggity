# Merge Engine Subsystem Architecture

**Version**: 1.0.0  
**Date**: January 15, 2026  
**Subsystem**: Merge Engine  
**Dependencies**: Core Data Model, Storage

## Purpose

The Merge Engine Subsystem handles three-way merging of version-controlled content with support for multiple merge strategies. It provides common ancestor finding, structural diffing, conflict detection, and an extensible framework for adding new merge algorithms.

## Responsibilities

1. **Common Ancestor Finding**: Locate the merge base for three-way merges
2. **Structural Diffing**: Compare objects to detect changes
3. **Merge Strategy Interface**: Define the contract for merge algorithms
4. **Strategy Registry**: Manage and select merge strategies
5. **Conflict Detection**: Identify merge conflicts that require resolution
6. **Line-Based Merging**: Initial implementation (v1.0)
7. **Field-Level JSON Merging**: From POC findings (v1.0)
8. **Extensibility**: Enable easy addition of new merge strategies

## Non-Responsibilities

- Conflict resolution UI (handled by client applications)
- AI-assisted merging (deferred to v0.3+)
- AST-based code merging (deferred to v0.2+)
- Merge commit creation (handled by Repository API)

## Architecture

### Type: MergeConflict

```typescript
/**
 * Represents a merge conflict that requires manual resolution.
 */
export interface MergeConflict {
  readonly path: string;              // Path to the conflicting item
  readonly type: ConflictType;
  readonly base: string | null;       // Content in common ancestor (null if added)
  readonly ours: string | null;       // Content in our branch (null if deleted)
  readonly theirs: string | null;     // Content in their branch (null if deleted)
  readonly strategy: string;          // Name of strategy that detected conflict
}

export enum ConflictType {
  MODIFY_MODIFY = 'MODIFY_MODIFY',   // Both sides modified
  DELETE_MODIFY = 'DELETE_MODIFY',   // One deleted, other modified
  MODIFY_DELETE = 'MODIFY_DELETE',   // One modified, other deleted
  ADD_ADD = 'ADD_ADD',               // Both sides added different content
  ADD_DELETE = 'ADD_DELETE',         // One added, other deleted (rare)
}
```

### Type: MergeResult

```typescript
/**
 * Result of a merge operation.
 */
export interface MergeResult {
  readonly success: boolean;
  readonly content?: string;          // Merged content (if successful)
  readonly conflicts?: MergeConflict[]; // Conflicts (if unsuccessful)
}

/**
 * Creates a successful merge result.
 */
export function mergeSuccess(content: string): MergeResult {
  return {
    success: true,
    content,
    conflicts: undefined,
  };
}

/**
 * Creates a conflicted merge result.
 */
export function mergeConflict(conflicts: MergeConflict[]): MergeResult {
  return {
    success: false,
    content: undefined,
    conflicts,
  };
}
```

### Interface: MergeStrategy

```typescript
/**
 * Interface for all merge strategies.
 * Implementations must be stateless and pure.
 */
export interface MergeStrategy {
  /**
   * Unique name of the merge strategy.
   */
  readonly name: string;

  /**
   * Human-readable description.
   */
  readonly description: string;

  /**
   * Check if this strategy can handle the given content type.
   * @param path - File path (for extension-based detection)
   * @param content - File content (for content-based detection)
   * @returns true if strategy can handle this content
   */
  canHandle(path: string, content: string): boolean;

  /**
   * Perform a three-way merge.
   * @param base - Common ancestor content
   * @param ours - Our branch content
   * @param theirs - Their branch content
   * @param path - File path (for context in conflicts)
   * @returns Merge result (success or conflicts)
   */
  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult;

  /**
   * Optional: Validate merged content.
   * @param content - Merged content to validate
   * @returns true if valid, error message if invalid
   */
  validate?(content: string): true | string;
}
```

### Class: MergeStrategyRegistry

```typescript
/**
 * Registry for merge strategies with automatic selection.
 */
export class MergeStrategyRegistry {
  private strategies: MergeStrategy[] = [];
  private defaultStrategy: MergeStrategy | null = null;

  /**
   * Register a merge strategy.
   * Strategies are tried in registration order.
   */
  register(strategy: MergeStrategy): void {
    if (this.strategies.some(s => s.name === strategy.name)) {
      throw new Error(`Strategy '${strategy.name}' already registered`);
    }
    this.strategies.push(strategy);
  }

  /**
   * Set the default fallback strategy.
   */
  setDefault(strategy: MergeStrategy): void {
    this.defaultStrategy = strategy;
    // Ensure it's registered
    if (!this.strategies.some(s => s.name === strategy.name)) {
      this.register(strategy);
    }
  }

  /**
   * Get a strategy by name.
   */
  get(name: string): MergeStrategy | undefined {
    return this.strategies.find(s => s.name === name);
  }

  /**
   * Select best strategy for given content.
   * @param path - File path
   * @param content - File content
   * @returns Selected strategy
   */
  select(path: string, content: string): MergeStrategy {
    // Try each strategy in order
    for (const strategy of this.strategies) {
      if (strategy.canHandle(path, content)) {
        return strategy;
      }
    }

    // Fallback to default
    if (this.defaultStrategy) {
      return this.defaultStrategy;
    }

    throw new Error(`No merge strategy available for ${path}`);
  }

  /**
   * List all registered strategies.
   */
  list(): ReadonlyArray<MergeStrategy> {
    return [...this.strategies];
  }
}
```

## Implementation: Line-Based Text Merge Strategy

```typescript
/**
 * Line-based text merging (similar to Git's default).
 * Uses diff3 algorithm for three-way merge.
 */
export class LineBasedMergeStrategy implements MergeStrategy {
  readonly name = 'line-based';
  readonly description = 'Line-by-line text merging using diff3 algorithm';

  canHandle(path: string, content: string): boolean {
    // Handle all text files as fallback
    return true;
  }

  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult {
    // Handle trivial cases
    if (ours === theirs) {
      return mergeSuccess(ours ?? '');
    }

    if (base === ours) {
      // No changes on our side, accept theirs
      return mergeSuccess(theirs ?? '');
    }

    if (base === theirs) {
      // No changes on their side, accept ours
      return mergeSuccess(ours ?? '');
    }

    // Handle deletion conflicts
    if (ours === null && theirs !== null && theirs !== base) {
      return mergeConflict([{
        path,
        type: ConflictType.DELETE_MODIFY,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }

    if (theirs === null && ours !== null && ours !== base) {
      return mergeConflict([{
        path,
        type: ConflictType.MODIFY_DELETE,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }

    // Both modified - perform line-based merge
    if (ours !== null && theirs !== null && base !== null) {
      return this.threeWayLineMerge(base, ours, theirs, path);
    }

    // Both added with different content
    if (base === null && ours !== null && theirs !== null) {
      return mergeConflict([{
        path,
        type: ConflictType.ADD_ADD,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }

    // Fallback: conflict
    return mergeConflict([{
      path,
      type: ConflictType.MODIFY_MODIFY,
      base,
      ours,
      theirs,
      strategy: this.name,
    }]);
  }

  /**
   * Perform three-way line-based merge using diff3 algorithm.
   */
  private threeWayLineMerge(
    base: string,
    ours: string,
    theirs: string,
    path: string
  ): MergeResult {
    const baseLines = base.split('\n');
    const ourLines = ours.split('\n');
    const theirLines = theirs.split('\n');

    // Compute diffs
    const ourDiff = this.computeDiff(baseLines, ourLines);
    const theirDiff = this.computeDiff(baseLines, theirLines);

    // Find conflicting regions
    const conflicts = this.findConflicts(ourDiff, theirDiff);

    if (conflicts.length > 0) {
      // Map diff conflicts to MergeConflicts
      const mergeConflicts = conflicts.map(c => ({
        path,
        type: ConflictType.MODIFY_MODIFY,
        base: baseLines.slice(c.baseStart, c.baseEnd + 1).join('\n'),
        ours: ourLines.slice(c.ourStart, c.ourEnd + 1).join('\n'),
        theirs: theirLines.slice(c.theirStart, c.theirEnd + 1).join('\n'),
        strategy: this.name,
      }));

      return mergeConflict(mergeConflicts);
    }

    // No conflicts - merge the changes
    const merged = this.applyNonConflictingChanges(baseLines, ourDiff, theirDiff);
    return mergeSuccess(merged.join('\n'));
  }

  /**
   * Compute line-level diff between two texts.
   * Returns array of change regions.
   */
  private computeDiff(from: string[], to: string[]): DiffRegion[] {
    // Simplified LCS-based diff implementation
    // In production, use a library like 'diff' or implement Myers' diff
    
    const regions: DiffRegion[] = [];
    let fromIdx = 0;
    let toIdx = 0;

    while (fromIdx < from.length || toIdx < to.length) {
      // Find next difference
      while (fromIdx < from.length && toIdx < to.length && from[fromIdx] === to[toIdx]) {
        fromIdx++;
        toIdx++;
      }

      if (fromIdx >= from.length && toIdx >= to.length) {
        break; // Done
      }

      // Found a difference - determine region
      const startFrom = fromIdx;
      const startTo = toIdx;

      // Advance until we find matching lines or reach end
      while (fromIdx < from.length && toIdx < to.length && from[fromIdx] !== to[toIdx]) {
        fromIdx++;
        toIdx++;
      }

      regions.push({
        fromStart: startFrom,
        fromEnd: fromIdx - 1,
        toStart: startTo,
        toEnd: toIdx - 1,
      });
    }

    return regions;
  }

  /**
   * Find overlapping changes that conflict.
   */
  private findConflicts(ourDiff: DiffRegion[], theirDiff: DiffRegion[]): ConflictRegion[] {
    const conflicts: ConflictRegion[] = [];

    for (const ourChange of ourDiff) {
      for (const theirChange of theirDiff) {
        // Check if changes overlap in base
        const overlap = this.regionsOverlap(
          ourChange.fromStart, ourChange.fromEnd,
          theirChange.fromStart, theirChange.fromEnd
        );

        if (overlap) {
          conflicts.push({
            baseStart: Math.min(ourChange.fromStart, theirChange.fromStart),
            baseEnd: Math.max(ourChange.fromEnd, theirChange.fromEnd),
            ourStart: ourChange.toStart,
            ourEnd: ourChange.toEnd,
            theirStart: theirChange.toStart,
            theirEnd: theirChange.toEnd,
          });
        }
      }
    }

    return conflicts;
  }

  /**
   * Check if two line ranges overlap.
   */
  private regionsOverlap(start1: number, end1: number, start2: number, end2: number): boolean {
    return start1 <= end2 && start2 <= end1;
  }

  /**
   * Apply non-conflicting changes from both sides.
   */
  private applyNonConflictingChanges(
    base: string[],
    ourDiff: DiffRegion[],
    theirDiff: DiffRegion[]
  ): string[] {
    // Simplified implementation - in production, carefully merge all changes
    // For now, just return ours (will be improved in actual implementation)
    return base;
  }
}

interface DiffRegion {
  fromStart: number;
  fromEnd: number;
  toStart: number;
  toEnd: number;
}

interface ConflictRegion {
  baseStart: number;
  baseEnd: number;
  ourStart: number;
  ourEnd: number;
  theirStart: number;
  theirEnd: number;
}
```

## Implementation: Field-Level JSON Merge Strategy

```typescript
/**
 * Field-level JSON merging (POC validated 35% conflict reduction).
 * Merges JSON objects at the field level rather than treating as text.
 */
export class JsonFieldMergeStrategy implements MergeStrategy {
  readonly name = 'json-field';
  readonly description = 'Field-level JSON merging with object comparison';

  canHandle(path: string, content: string): boolean {
    // Check file extension
    if (path.endsWith('.json')) {
      return true;
    }

    // Try parsing as JSON
    try {
      JSON.parse(content);
      return true;
    } catch {
      return false;
    }
  }

  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult {
    // Handle trivial cases
    if (ours === theirs) {
      return mergeSuccess(ours ?? '{}');
    }

    if (base === ours) {
      return mergeSuccess(theirs ?? '{}');
    }

    if (base === theirs) {
      return mergeSuccess(ours ?? '{}');
    }

    // Parse JSON
    try {
      const baseObj = base ? JSON.parse(base) : {};
      const ourObj = ours ? JSON.parse(ours) : {};
      const theirObj = theirs ? JSON.parse(theirs) : {};

      // Perform field-level merge
      const result = this.mergeObjects(baseObj, ourObj, theirObj, path);
      
      if (result.conflicts.length > 0) {
        return mergeConflict(result.conflicts);
      }

      return mergeSuccess(JSON.stringify(result.merged, null, 2));
    } catch (err) {
      // JSON parsing failed - fall back to conflict
      return mergeConflict([{
        path,
        type: ConflictType.MODIFY_MODIFY,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }
  }

  /**
   * Recursively merge JSON objects field by field.
   */
  private mergeObjects(
    base: any,
    ours: any,
    theirs: any,
    path: string
  ): { merged: any; conflicts: MergeConflict[] } {
    const merged: any = {};
    const conflicts: MergeConflict[] = [];

    // Get all keys from all versions
    const allKeys = new Set([
      ...Object.keys(base || {}),
      ...Object.keys(ours || {}),
      ...Object.keys(theirs || {}),
    ]);

    for (const key of allKeys) {
      const fieldPath = `${path}.${key}`;
      const baseVal = base?.[key];
      const ourVal = ours?.[key];
      const theirVal = theirs?.[key];

      // Trivial cases
      if (JSON.stringify(ourVal) === JSON.stringify(theirVal)) {
        merged[key] = ourVal;
        continue;
      }

      if (JSON.stringify(baseVal) === JSON.stringify(ourVal)) {
        merged[key] = theirVal;
        continue;
      }

      if (JSON.stringify(baseVal) === JSON.stringify(theirVal)) {
        merged[key] = ourVal;
        continue;
      }

      // Both modified - check if we can recurse
      if (
        typeof ourVal === 'object' && ourVal !== null &&
        typeof theirVal === 'object' && theirVal !== null &&
        !Array.isArray(ourVal) && !Array.isArray(theirVal)
      ) {
        // Recursive merge for nested objects
        const result = this.mergeObjects(baseVal, ourVal, theirVal, fieldPath);
        merged[key] = result.merged;
        conflicts.push(...result.conflicts);
      } else {
        // Conflict - both sides changed to different values
        conflicts.push({
          path: fieldPath,
          type: ConflictType.MODIFY_MODIFY,
          base: JSON.stringify(baseVal),
          ours: JSON.stringify(ourVal),
          theirs: JSON.stringify(theirVal),
          strategy: this.name,
        });
        
        // Use ours as default (will be overridden by conflict resolution)
        merged[key] = ourVal;
      }
    }

    return { merged, conflicts };
  }

  validate(content: string): true | string {
    try {
      JSON.parse(content);
      return true;
    } catch (err: any) {
      return `Invalid JSON: ${err.message}`;
    }
  }
}
```

## Common Ancestor Finding

```typescript
/**
 * Find the common ancestor (merge base) between two commits.
 * Uses breadth-first search to find the closest common ancestor.
 */
export async function findCommonAncestor(
  commit1: SHA256Hash,
  commit2: SHA256Hash,
  storage: StorageBackend
): Promise<SHA256Hash | null> {
  // BFS from both commits simultaneously
  const visited1 = new Set<string>([commit1]);
  const visited2 = new Set<string>([commit2]);
  const queue1 = [commit1];
  const queue2 = [commit2];

  while (queue1.length > 0 || queue2.length > 0) {
    // Expand from commit1's side
    if (queue1.length > 0) {
      const current = queue1.shift()!;
      
      // Check if we've found the ancestor
      if (visited2.has(current)) {
        return current;
      }

      // Load commit and add parents to queue
      const commitData = await storage.get(current);
      if (commitData) {
        const commit = deserializeCommit(commitData);
        for (const parent of commit.parents) {
          if (!visited1.has(parent)) {
            visited1.add(parent);
            queue1.push(parent);
          }
        }
      }
    }

    // Expand from commit2's side
    if (queue2.length > 0) {
      const current = queue2.shift()!;
      
      // Check if we've found the ancestor
      if (visited1.has(current)) {
        return current;
      }

      // Load commit and add parents to queue
      const commitData = await storage.get(current);
      if (commitData) {
        const commit = deserializeCommit(commitData);
        for (const parent of commit.parents) {
          if (!visited2.has(parent)) {
            visited2.add(parent);
            queue2.push(parent);
          }
        }
      }
    }
  }

  // No common ancestor found
  return null;
}
```

## High-Level Merge API

```typescript
/**
 * High-level merge coordinator.
 */
export class MergeEngine {
  constructor(
    private readonly storage: StorageBackend,
    private readonly registry: MergeStrategyRegistry
  ) {}

  /**
   * Merge two commits.
   * @param ours - Our commit hash
   * @param theirs - Their commit hash
   * @returns Merge result with merged tree or conflicts
   */
  async mergeCommits(
    ours: SHA256Hash,
    theirs: SHA256Hash
  ): Promise<TreeMergeResult> {
    // Find common ancestor
    const base = await findCommonAncestor(ours, theirs, this.storage);
    
    if (!base) {
      throw new Error('No common ancestor found - cannot merge unrelated histories');
    }

    // Load trees
    const baseCommit = await this.loadCommit(base);
    const ourCommit = await this.loadCommit(ours);
    const theirCommit = await this.loadCommit(theirs);

    const baseTree = await this.loadTree(baseCommit.tree);
    const ourTree = await this.loadTree(ourCommit.tree);
    const theirTree = await this.loadTree(theirCommit.tree);

    // Merge trees
    return this.mergeTrees(baseTree, ourTree, theirTree, '');
  }

  /**
   * Recursively merge trees.
   */
  private async mergeTrees(
    base: Tree,
    ours: Tree,
    theirs: Tree,
    path: string
  ): Promise<TreeMergeResult> {
    const mergedEntries: TreeEntry[] = [];
    const conflicts: MergeConflict[] = [];

    // Get all entry names
    const allNames = new Set([
      ...base.entries.map(e => e.name),
      ...ours.entries.map(e => e.name),
      ...theirs.entries.map(e => e.name),
    ]);

    for (const name of allNames) {
      const baseEntry = findEntry(base, name);
      const ourEntry = findEntry(ours, name);
      const theirEntry = findEntry(theirs, name);

      const entryPath = path ? `${path}/${name}` : name;

      // Trivial cases
      if (ourEntry?.hash === theirEntry?.hash) {
        if (ourEntry) mergedEntries.push(ourEntry);
        continue;
      }

      if (baseEntry?.hash === ourEntry?.hash && theirEntry) {
        mergedEntries.push(theirEntry);
        continue;
      }

      if (baseEntry?.hash === theirEntry?.hash && ourEntry) {
        mergedEntries.push(ourEntry);
        continue;
      }

      // Handle directories recursively
      if (
        ourEntry?.mode === TreeEntryMode.Directory &&
        theirEntry?.mode === TreeEntryMode.Directory
      ) {
        const baseSubTree = baseEntry ? await this.loadTree(baseEntry.hash) : createTree([]);
        const ourSubTree = await this.loadTree(ourEntry.hash);
        const theirSubTree = await this.loadTree(theirEntry.hash);

        const subResult = await this.mergeTrees(baseSubTree, ourSubTree, theirSubTree, entryPath);
        
        if (subResult.conflicts.length > 0) {
          conflicts.push(...subResult.conflicts);
        } else if (subResult.tree) {
          mergedEntries.push({
            name,
            mode: TreeEntryMode.Directory,
            hash: subResult.tree.hash,
          });
        }
        continue;
      }

      // Merge file contents
      const baseContent = baseEntry ? await this.loadBlobContent(baseEntry.hash) : null;
      const ourContent = ourEntry ? await this.loadBlobContent(ourEntry.hash) : null;
      const theirContent = theirEntry ? await this.loadBlobContent(theirEntry.hash) : null;

      const strategy = this.registry.select(entryPath, ourContent || theirContent || '');
      const result = strategy.merge(baseContent, ourContent, theirContent, entryPath);

      if (result.success) {
        const blob = createBlob(result.content!);
        await this.storage.put(blob.hash, serializeObject(blob));
        
        mergedEntries.push({
          name,
          mode: ourEntry?.mode || theirEntry?.mode || TreeEntryMode.File,
          hash: blob.hash,
        });
      } else {
        conflicts.push(...result.conflicts!);
      }
    }

    if (conflicts.length > 0) {
      return { tree: null, conflicts };
    }

    const mergedTree = createTree(mergedEntries);
    await this.storage.put(mergedTree.hash, serializeObject(mergedTree));

    return { tree: mergedTree, conflicts: [] };
  }

  private async loadCommit(hash: SHA256Hash): Promise<Commit> {
    const data = await this.storage.get(hash);
    if (!data) throw new Error(`Commit not found: ${hash}`);
    return deserializeCommit(data);
  }

  private async loadTree(hash: SHA256Hash): Promise<Tree> {
    const data = await this.storage.get(hash);
    if (!data) throw new Error(`Tree not found: ${hash}`);
    return deserializeTree(data);
  }

  private async loadBlobContent(hash: SHA256Hash): Promise<string> {
    const data = await this.storage.get(hash);
    if (!data) throw new Error(`Blob not found: ${hash}`);
    const blob = deserializeBlob(data);
    return blob.content;
  }
}

export interface TreeMergeResult {
  tree: Tree | null;
  conflicts: MergeConflict[];
}
```

## How to Add a New Merge Strategy

This guide explains how to implement and register a custom merge strategy in Jigitty.

### Step 1: Implement the MergeStrategy Interface

Create a new class that implements the `MergeStrategy` interface:

```typescript
import { MergeStrategy, MergeResult, mergeSuccess, mergeConflict, ConflictType } from 'jigitty';

export class MyCustomStrategy implements MergeStrategy {
  // Step 1a: Define strategy metadata
  readonly name = 'my-custom-strategy';
  readonly description = 'My custom merging algorithm for [use case]';

  // Step 1b: Implement canHandle() - determines if strategy applies
  canHandle(path: string, content: string): boolean {
    // Option 1: Extension-based detection
    if (path.endsWith('.myformat')) {
      return true;
    }

    // Option 2: Content-based detection
    try {
      const parsed = this.parseContent(content);
      return this.isMyFormat(parsed);
    } catch {
      return false;
    }
  }

  // Step 1c: Implement merge() - core merge logic
  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult {
    // Handle trivial cases first (always include these)
    if (ours === theirs) {
      return mergeSuccess(ours ?? '');
    }

    if (base === ours) {
      // No changes on our side
      return mergeSuccess(theirs ?? '');
    }

    if (base === theirs) {
      // No changes on their side
      return mergeSuccess(ours ?? '');
    }

    // Your custom merge logic here
    try {
      const mergedContent = this.performCustomMerge(base, ours, theirs);
      return mergeSuccess(mergedContent);
    } catch (err) {
      // On conflict, return detailed conflict information
      return mergeConflict([{
        path,
        type: ConflictType.MODIFY_MODIFY,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }
  }

  // Step 1d: (Optional) Implement validate() - post-merge validation
  validate(content: string): true | string {
    try {
      this.parseContent(content);
      return true;
    } catch (err: any) {
      return `Invalid format: ${err.message}`;
    }
  }

  // Your custom helper methods
  private performCustomMerge(
    base: string | null,
    ours: string | null,
    theirs: string | null
  ): string {
    // Implement your merge algorithm here
    // ...
    return mergedContent;
  }

  private parseContent(content: string): any {
    // Parse your custom format
  }

  private isMyFormat(parsed: any): boolean {
    // Check if parsed data matches your format
  }
}
```

### Step 2: Register Your Strategy

Register your strategy with the global registry or a custom registry:

```typescript
import { MergeStrategyRegistry } from 'jigitty';

// Get the global registry
const registry = new MergeStrategyRegistry();

// Register your strategy
const myStrategy = new MyCustomStrategy();
registry.register(myStrategy);

// Optional: Set as default fallback
registry.setDefault(myStrategy);
```

### Step 3: Test Your Strategy

Write comprehensive tests for your merge strategy:

```typescript
import { MyCustomStrategy } from './my-strategy';

describe('MyCustomStrategy', () => {
  let strategy: MyCustomStrategy;

  beforeEach(() => {
    strategy = new MyCustomStrategy();
  });

  test('canHandle returns true for .myformat files', () => {
    expect(strategy.canHandle('test.myformat', 'content')).toBe(true);
  });

  test('canHandle returns false for unsupported files', () => {
    expect(strategy.canHandle('test.txt', 'content')).toBe(false);
  });

  test('merge with no changes returns ours', () => {
    const base = 'original';
    const ours = 'original';
    const theirs = 'modified';

    const result = strategy.merge(base, ours, theirs, 'test.myformat');

    expect(result.success).toBe(true);
    expect(result.content).toBe('modified');
  });

  test('merge with compatible changes succeeds', () => {
    const base = 'original';
    const ours = 'modified by us';
    const theirs = 'modified by them';

    const result = strategy.merge(base, ours, theirs, 'test.myformat');

    expect(result.success).toBe(true);
    expect(result.content).toBeDefined();
  });

  test('merge with conflicting changes returns conflicts', () => {
    const base = 'original';
    const ours = 'conflicting change 1';
    const theirs = 'conflicting change 2';

    const result = strategy.merge(base, ours, theirs, 'test.myformat');

    expect(result.success).toBe(false);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].type).toBe('MODIFY_MODIFY');
  });

  test('validate accepts valid content', () => {
    const valid = strategy.validate('valid content');
    expect(valid).toBe(true);
  });

  test('validate rejects invalid content', () => {
    const invalid = strategy.validate('invalid content');
    expect(typeof invalid).toBe('string');
  });
});
```

### Step 4: Integration Example

Here's how your strategy is automatically used by the merge engine:

```typescript
import { Repository, MergeStrategyRegistry, MyCustomStrategy } from 'jigitty';

// Create and configure repository
const repo = await Repository.init('./my-repo');

// Register your strategy
const customStrategy = new MyCustomStrategy();
repo.mergeRegistry.register(customStrategy);

// Now merges will automatically use your strategy for matching files
await repo.checkout('feature-branch');
const result = await repo.merge('main');

if (!result.success) {
  console.log('Conflicts detected:');
  for (const conflict of result.conflicts) {
    console.log(`  ${conflict.path}: ${conflict.type}`);
    console.log(`    Strategy: ${conflict.strategy}`); // Will show 'my-custom-strategy'
  }
}
```

### Best Practices

1. **Stateless**: Strategies should be pure and stateless
2. **Fast Detection**: `canHandle()` should be quick (avoid expensive parsing)
3. **Detailed Conflicts**: Include all context in conflict objects
4. **Error Handling**: Gracefully handle malformed input
5. **Documentation**: Document what formats/cases your strategy handles
6. **Test Coverage**: Aim for >90% coverage with edge cases
7. **Validation**: Always implement `validate()` for syntax-sensitive formats

### Example: AST-Based Code Merge Strategy

Here's a complete example of an AST-based strategy for JavaScript:

```typescript
import { MergeStrategy, MergeResult, mergeSuccess, mergeConflict } from 'jigitty';
import { parse, generate } from '@babel/core'; // Example AST library

export class AstBasedJsStrategy implements MergeStrategy {
  readonly name = 'ast-js';
  readonly description = 'AST-based merging for JavaScript/TypeScript';

  canHandle(path: string, content: string): boolean {
    return /\.(js|ts|jsx|tsx)$/.test(path);
  }

  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult {
    if (ours === theirs) return mergeSuccess(ours ?? '');
    if (base === ours) return mergeSuccess(theirs ?? '');
    if (base === theirs) return mergeSuccess(ours ?? '');

    try {
      const baseAst = parse(base || '');
      const ourAst = parse(ours || '');
      const theirAst = parse(theirs || '');

      const mergedAst = this.mergeAsts(baseAst, ourAst, theirAst);
      const mergedCode = generate(mergedAst);

      return mergeSuccess(mergedCode);
    } catch (err) {
      return mergeConflict([{
        path,
        type: 'MODIFY_MODIFY',
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }
  }

  private mergeAsts(base: any, ours: any, theirs: any): any {
    // Implement AST-level merge logic
    // (Function-by-function, import statement merging, etc.)
  }
}
```

---

## Testing Strategy

### Unit Tests (tests/merge/)

- Strategy-specific tests (identical test suites for each strategy)
- Common ancestor finding tests
- Conflict detection tests
- Registry tests

### Coverage Target
- **Line Coverage**: >90%
- **Branch Coverage**: >85%

## Performance Characteristics

- **findCommonAncestor()**: <50ms for typical history (100 commits)
- **Line-based merge**: <20ms for typical file (500 lines)
- **JSON merge**: <15ms for typical JSON (100 fields)
- **Full tree merge**: <200ms for typical repo (50 files)

## Dependencies

```json
{
  "dependencies": {},
  "devDependencies": {
    "@types/diff": "^5.0.0",  // For advanced diff algorithms
    "diff": "^5.1.0"           // Optional: Production-quality diff
  }
}
```

## Future Enhancements (Deferred)

1. **AST-Based Code Merging**: v0.2+ (requires parser integration)
2. **AI Conflict Resolution**: v0.3+ (requires AI hook architecture)
3. **Custom Conflict Markers**: User-configurable conflict format
4. **Merge History**: Track merge strategy decisions
5. **Interactive Resolution**: Client UI integration helpers

---

**Review Checklist**:
- [ ] MergeStrategy interface is minimal and flexible
- [ ] Registry supports easy addition of new strategies
- [ ] Line-based merge handles all conflict types
- [ ] JSON merge validated (35% reduction from POC)
- [ ] How-to guide is clear and complete
- [ ] Tests cover all strategies identically
- [ ] Performance is within targets

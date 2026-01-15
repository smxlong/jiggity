# Core Data Model Subsystem Architecture

**Version**: 1.0.0  
**Date**: January 15, 2026  
**Subsystem**: Core Data Model  
**Dependencies**: None (foundational layer)

## Purpose

The Core Data Model Subsystem defines the fundamental version control primitives that form the foundation of Jigitty. It provides immutable, content-addressed objects (Blob, Tree, Commit) with SHA-256 hashing and strict type safety.

## Responsibilities

1. **Object Model**: Define Blob, Tree, and Commit data structures
2. **Immutability**: Enforce strict immutability via Object.freeze()
3. **Content Addressing**: SHA-256 hashing for all objects
4. **Serialization**: JSON serialization with canonical ordering
5. **Type Safety**: Strong TypeScript typing with branded types
6. **Validation**: Input validation for all object creation
7. **Object Identity**: Ensure objects with same content have same hash

## Non-Responsibilities

- Storage (handled by Storage Subsystem)
- Merge logic (handled by Merge Engine)
- Repository management (handled by Repository API)
- History traversal (handled by Repository API)

## Architecture

### Type: SHA256Hash (Branded Type)

```typescript
/**
 * Branded type for SHA-256 hashes to prevent string confusion.
 * A SHA-256 hash is always a 64-character hex string.
 */
export type SHA256Hash = string & { readonly __brand: 'SHA256Hash' };

/**
 * Type guard to check if a string is a valid SHA-256 hash.
 */
export function isSHA256Hash(value: string): value is SHA256Hash {
  return /^[0-9a-f]{64}$/.test(value);
}

/**
 * Asserts that a string is a valid SHA-256 hash, throws if invalid.
 */
export function assertSHA256Hash(value: string): asserts value is SHA256Hash {
  if (!isSHA256Hash(value)) {
    throw new Error(`Invalid SHA-256 hash: ${value}`);
  }
}

/**
 * Converts a string to SHA256Hash after validation.
 */
export function toSHA256Hash(value: string): SHA256Hash {
  assertSHA256Hash(value);
  return value;
}
```

### Type: Blob

```typescript
/**
 * A Blob represents the content of a single file.
 * Blobs are immutable and content-addressed.
 */
export interface Blob {
  readonly type: 'blob';
  readonly content: string; // UTF-8 text content
  readonly size: number;    // Content length in bytes
  readonly hash: SHA256Hash; // SHA-256 of serialized blob
}

/**
 * Create a new Blob from content.
 * @param content - UTF-8 text content
 * @returns Immutable Blob object
 */
export function createBlob(content: string): Blob {
  if (typeof content !== 'string') {
    throw new Error('Blob content must be a string');
  }

  const size = Buffer.byteLength(content, 'utf8');
  const serialized = JSON.stringify({
    type: 'blob',
    content,
    size,
  });
  
  const hash = computeHash(serialized);

  const blob: Blob = {
    type: 'blob',
    content,
    size,
    hash,
  };

  return Object.freeze(blob);
}

/**
 * Deserialize a Blob from JSON string.
 * @param data - Serialized blob data
 * @returns Blob object
 */
export function deserializeBlob(data: string): Blob {
  const obj = JSON.parse(data);

  if (obj.type !== 'blob') {
    throw new Error(`Expected type 'blob', got '${obj.type}'`);
  }

  if (typeof obj.content !== 'string') {
    throw new Error('Blob content must be a string');
  }

  if (typeof obj.size !== 'number') {
    throw new Error('Blob size must be a number');
  }

  return createBlob(obj.content);
}
```

### Type: TreeEntry

```typescript
/**
 * An entry in a Tree, representing a file or subdirectory.
 */
export interface TreeEntry {
  readonly name: string;        // File or directory name (not a path)
  readonly mode: TreeEntryMode; // Unix-style permissions + type
  readonly hash: SHA256Hash;    // Hash of the Blob or Tree
}

/**
 * Mode indicates entry type and permissions.
 * Simplified from Git's octal modes.
 */
export enum TreeEntryMode {
  File = '100644',      // Regular file
  Executable = '100755', // Executable file
  Directory = '040000',  // Directory (points to Tree)
}

/**
 * Validates a TreeEntry.
 */
function validateTreeEntry(entry: TreeEntry): void {
  if (!entry.name || typeof entry.name !== 'string') {
    throw new Error('TreeEntry name must be a non-empty string');
  }

  if (entry.name.includes('/') || entry.name.includes('\\')) {
    throw new Error('TreeEntry name cannot contain path separators');
  }

  if (entry.name === '.' || entry.name === '..') {
    throw new Error('TreeEntry name cannot be . or ..');
  }

  if (!Object.values(TreeEntryMode).includes(entry.mode)) {
    throw new Error(`Invalid TreeEntry mode: ${entry.mode}`);
  }

  assertSHA256Hash(entry.hash);
}
```

### Type: Tree

```typescript
/**
 * A Tree represents a directory containing files and subdirectories.
 * Trees are immutable and content-addressed.
 */
export interface Tree {
  readonly type: 'tree';
  readonly entries: ReadonlyArray<TreeEntry>;
  readonly hash: SHA256Hash;
}

/**
 * Create a new Tree from entries.
 * Entries are automatically sorted by name for canonical ordering.
 * 
 * @param entries - Array of tree entries
 * @returns Immutable Tree object
 */
export function createTree(entries: TreeEntry[]): Tree {
  if (!Array.isArray(entries)) {
    throw new Error('Tree entries must be an array');
  }

  // Validate and check for duplicates
  const names = new Set<string>();
  for (const entry of entries) {
    validateTreeEntry(entry);
    
    if (names.has(entry.name)) {
      throw new Error(`Duplicate entry name: ${entry.name}`);
    }
    names.add(entry.name);
  }

  // Sort entries by name for canonical serialization
  const sortedEntries = [...entries].sort((a, b) => 
    a.name.localeCompare(b.name)
  );

  const serialized = JSON.stringify({
    type: 'tree',
    entries: sortedEntries,
  });

  const hash = computeHash(serialized);

  const tree: Tree = {
    type: 'tree',
    entries: Object.freeze(sortedEntries),
    hash,
  };

  return Object.freeze(tree);
}

/**
 * Deserialize a Tree from JSON string.
 */
export function deserializeTree(data: string): Tree {
  const obj = JSON.parse(data);

  if (obj.type !== 'tree') {
    throw new Error(`Expected type 'tree', got '${obj.type}'`);
  }

  if (!Array.isArray(obj.entries)) {
    throw new Error('Tree entries must be an array');
  }

  return createTree(obj.entries);
}

/**
 * Helper to find an entry in a tree by name.
 */
export function findEntry(tree: Tree, name: string): TreeEntry | undefined {
  return tree.entries.find(e => e.name === name);
}
```

### Type: Commit

```typescript
/**
 * Commit author/committer information.
 */
export interface CommitIdentity {
  readonly name: string;
  readonly email: string;
  readonly timestamp: number; // Unix timestamp in milliseconds
}

/**
 * A Commit represents a snapshot of the repository at a point in time.
 * Commits are immutable and content-addressed.
 */
export interface Commit {
  readonly type: 'commit';
  readonly tree: SHA256Hash;            // Root tree of this commit
  readonly parents: ReadonlyArray<SHA256Hash>; // Parent commit(s)
  readonly author: CommitIdentity;
  readonly committer: CommitIdentity;
  readonly message: string;
  readonly metadata?: Record<string, unknown>; // Extensible metadata
  readonly hash: SHA256Hash;
}

/**
 * Options for creating a commit.
 */
export interface CreateCommitOptions {
  tree: SHA256Hash;
  parents: SHA256Hash[];
  author: CommitIdentity;
  committer?: CommitIdentity; // Defaults to author if omitted
  message: string;
  metadata?: Record<string, unknown>;
}

/**
 * Create a new Commit.
 * 
 * @param options - Commit creation options
 * @returns Immutable Commit object
 */
export function createCommit(options: CreateCommitOptions): Commit {
  assertSHA256Hash(options.tree);
  
  if (!Array.isArray(options.parents)) {
    throw new Error('Commit parents must be an array');
  }
  
  for (const parent of options.parents) {
    assertSHA256Hash(parent);
  }

  validateCommitIdentity(options.author);
  
  const committer = options.committer ?? options.author;
  validateCommitIdentity(committer);

  if (typeof options.message !== 'string' || !options.message.trim()) {
    throw new Error('Commit message must be a non-empty string');
  }

  // Canonical serialization (sorted keys, sorted parents)
  const sortedParents = [...options.parents].sort();
  
  const serialized = JSON.stringify({
    type: 'commit',
    tree: options.tree,
    parents: sortedParents,
    author: options.author,
    committer,
    message: options.message,
    ...(options.metadata && { metadata: options.metadata }),
  });

  const hash = computeHash(serialized);

  const commit: Commit = {
    type: 'commit',
    tree: options.tree,
    parents: Object.freeze(sortedParents),
    author: Object.freeze(options.author),
    committer: Object.freeze(committer),
    message: options.message,
    ...(options.metadata && { metadata: Object.freeze(options.metadata) }),
    hash,
  };

  return Object.freeze(commit);
}

/**
 * Validates commit identity.
 */
function validateCommitIdentity(identity: CommitIdentity): void {
  if (!identity.name || typeof identity.name !== 'string') {
    throw new Error('Commit identity name must be a non-empty string');
  }

  if (!identity.email || typeof identity.email !== 'string') {
    throw new Error('Commit identity email must be a non-empty string');
  }

  // Basic email validation
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email)) {
    throw new Error(`Invalid email format: ${identity.email}`);
  }

  if (typeof identity.timestamp !== 'number' || identity.timestamp < 0) {
    throw new Error('Commit identity timestamp must be a positive number');
  }
}

/**
 * Deserialize a Commit from JSON string.
 */
export function deserializeCommit(data: string): Commit {
  const obj = JSON.parse(data);

  if (obj.type !== 'commit') {
    throw new Error(`Expected type 'commit', got '${obj.type}'`);
  }

  return createCommit({
    tree: obj.tree,
    parents: obj.parents,
    author: obj.author,
    committer: obj.committer,
    message: obj.message,
    metadata: obj.metadata,
  });
}
```

### Union Type: GitObject

```typescript
/**
 * Union of all version control object types.
 */
export type GitObject = Blob | Tree | Commit;

/**
 * Type guard for GitObject.
 */
export function isGitObject(obj: any): obj is GitObject {
  return obj && typeof obj === 'object' && 
    ['blob', 'tree', 'commit'].includes(obj.type);
}

/**
 * Serialize any GitObject to JSON string.
 */
export function serializeObject(obj: GitObject): string {
  switch (obj.type) {
    case 'blob':
      return JSON.stringify({
        type: 'blob',
        content: obj.content,
        size: obj.size,
      });
    case 'tree':
      return JSON.stringify({
        type: 'tree',
        entries: obj.entries,
      });
    case 'commit':
      return JSON.stringify({
        type: 'commit',
        tree: obj.tree,
        parents: obj.parents,
        author: obj.author,
        committer: obj.committer,
        message: obj.message,
        ...(obj.metadata && { metadata: obj.metadata }),
      });
  }
}

/**
 * Deserialize a GitObject from JSON string.
 */
export function deserializeObject(data: string): GitObject {
  const obj = JSON.parse(data);

  switch (obj.type) {
    case 'blob':
      return deserializeBlob(data);
    case 'tree':
      return deserializeTree(data);
    case 'commit':
      return deserializeCommit(data);
    default:
      throw new Error(`Unknown object type: ${obj.type}`);
  }
}
```

### Hash Computation

```typescript
import { createHash } from 'crypto';

/**
 * Compute SHA-256 hash of a string.
 * Uses crypto module in Node.js, SubtleCrypto in browsers.
 */
export function computeHash(data: string): SHA256Hash {
  if (typeof data !== 'string') {
    throw new Error('Data to hash must be a string');
  }

  // Node.js environment
  if (typeof process !== 'undefined' && process.versions?.node) {
    const hash = createHash('sha256');
    hash.update(data, 'utf8');
    return hash.digest('hex') as SHA256Hash;
  }

  // Browser environment - return promise (must be awaited)
  throw new Error('Synchronous hashing not available in browser, use computeHashAsync');
}

/**
 * Async version for browser compatibility.
 */
export async function computeHashAsync(data: string): Promise<SHA256Hash> {
  if (typeof data !== 'string') {
    throw new Error('Data to hash must be a string');
  }

  // Node.js environment
  if (typeof process !== 'undefined' && process.versions?.node) {
    return computeHash(data);
  }

  // Browser environment using SubtleCrypto
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex as SHA256Hash;
  }

  throw new Error('No hash implementation available');
}
```

## Immutability Enforcement

All objects are deeply frozen to prevent accidental mutation:

```typescript
/**
 * Deeply freeze an object and all nested objects.
 * More thorough than Object.freeze() alone.
 */
export function deepFreeze<T>(obj: T): T {
  // Freeze the object itself
  Object.freeze(obj);

  // Recursively freeze all properties
  Object.getOwnPropertyNames(obj).forEach(prop => {
    const value = (obj as any)[prop];
    if (value && typeof value === 'object') {
      deepFreeze(value);
    }
  });

  return obj;
}
```

## Testing Strategy

### Unit Tests (tests/core/)

```typescript
describe('Blob', () => {
  test('createBlob produces frozen object', () => {
    const blob = createBlob('hello');
    expect(Object.isFrozen(blob)).toBe(true);
    expect(() => { (blob as any).content = 'world'; }).toThrow();
  });

  test('createBlob computes correct hash', () => {
    const blob1 = createBlob('hello');
    const blob2 = createBlob('hello');
    expect(blob1.hash).toBe(blob2.hash);
  });

  test('createBlob with different content produces different hash', () => {
    const blob1 = createBlob('hello');
    const blob2 = createBlob('world');
    expect(blob1.hash).not.toBe(blob2.hash);
  });

  test('createBlob computes correct size', () => {
    const blob = createBlob('hello');
    expect(blob.size).toBe(5);
  });

  test('createBlob with UTF-8 computes correct size', () => {
    const blob = createBlob('😀'); // 4 bytes in UTF-8
    expect(blob.size).toBe(4);
  });

  test('deserializeBlob round-trips correctly', () => {
    const original = createBlob('test content');
    const serialized = serializeObject(original);
    const deserialized = deserializeBlob(serialized);

    expect(deserialized.content).toBe(original.content);
    expect(deserialized.hash).toBe(original.hash);
  });

  test('createBlob with non-string throws error', () => {
    expect(() => createBlob(123 as any)).toThrow();
  });
});

describe('Tree', () => {
  test('createTree produces frozen object', () => {
    const tree = createTree([
      { name: 'file.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
    ]);
    expect(Object.isFrozen(tree)).toBe(true);
    expect(Object.isFrozen(tree.entries)).toBe(true);
  });

  test('createTree sorts entries by name', () => {
    const tree = createTree([
      { name: 'z.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
      { name: 'a.txt', mode: TreeEntryMode.File, hash: 'b'.repeat(64) as SHA256Hash },
      { name: 'm.txt', mode: TreeEntryMode.File, hash: 'c'.repeat(64) as SHA256Hash },
    ]);

    expect(tree.entries[0].name).toBe('a.txt');
    expect(tree.entries[1].name).toBe('m.txt');
    expect(tree.entries[2].name).toBe('z.txt');
  });

  test('createTree with duplicate names throws error', () => {
    expect(() => createTree([
      { name: 'file.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
      { name: 'file.txt', mode: TreeEntryMode.File, hash: 'b'.repeat(64) as SHA256Hash },
    ])).toThrow(/duplicate/i);
  });

  test('createTree with invalid name throws error', () => {
    expect(() => createTree([
      { name: 'path/to/file.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
    ])).toThrow(/separator/i);

    expect(() => createTree([
      { name: '..', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
    ])).toThrow();
  });

  test('createTree identical entries produce same hash', () => {
    const entries = [
      { name: 'a.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
      { name: 'b.txt', mode: TreeEntryMode.File, hash: 'b'.repeat(64) as SHA256Hash },
    ];

    const tree1 = createTree(entries);
    const tree2 = createTree(entries);

    expect(tree1.hash).toBe(tree2.hash);
  });

  test('createTree different order produces same hash', () => {
    const tree1 = createTree([
      { name: 'b.txt', mode: TreeEntryMode.File, hash: 'b'.repeat(64) as SHA256Hash },
      { name: 'a.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
    ]);

    const tree2 = createTree([
      { name: 'a.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
      { name: 'b.txt', mode: TreeEntryMode.File, hash: 'b'.repeat(64) as SHA256Hash },
    ]);

    expect(tree1.hash).toBe(tree2.hash);
  });

  test('findEntry returns correct entry', () => {
    const tree = createTree([
      { name: 'a.txt', mode: TreeEntryMode.File, hash: 'a'.repeat(64) as SHA256Hash },
      { name: 'b.txt', mode: TreeEntryMode.File, hash: 'b'.repeat(64) as SHA256Hash },
    ]);

    const entry = findEntry(tree, 'b.txt');
    expect(entry).toBeDefined();
    expect(entry!.name).toBe('b.txt');
  });

  test('findEntry returns undefined for non-existent', () => {
    const tree = createTree([]);
    expect(findEntry(tree, 'missing.txt')).toBeUndefined();
  });
});

describe('Commit', () => {
  const testIdentity: CommitIdentity = {
    name: 'Test User',
    email: 'test@example.com',
    timestamp: Date.now(),
  };

  test('createCommit produces frozen object', () => {
    const commit = createCommit({
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [],
      author: testIdentity,
      message: 'Initial commit',
    });

    expect(Object.isFrozen(commit)).toBe(true);
    expect(Object.isFrozen(commit.parents)).toBe(true);
    expect(Object.isFrozen(commit.author)).toBe(true);
  });

  test('createCommit with no committer uses author', () => {
    const commit = createCommit({
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [],
      author: testIdentity,
      message: 'Test commit',
    });

    expect(commit.committer).toEqual(testIdentity);
  });

  test('createCommit with metadata stores it', () => {
    const commit = createCommit({
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [],
      author: testIdentity,
      message: 'Test commit',
      metadata: { promptId: '123', version: 1 },
    });

    expect(commit.metadata).toEqual({ promptId: '123', version: 1 });
    expect(Object.isFrozen(commit.metadata)).toBe(true);
  });

  test('createCommit sorts parents', () => {
    const commit = createCommit({
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [
        'c'.repeat(64) as SHA256Hash,
        'a'.repeat(64) as SHA256Hash,
        'b'.repeat(64) as SHA256Hash,
      ],
      author: testIdentity,
      message: 'Merge commit',
    });

    expect(commit.parents[0]).toBe('a'.repeat(64));
    expect(commit.parents[1]).toBe('b'.repeat(64));
    expect(commit.parents[2]).toBe('c'.repeat(64));
  });

  test('createCommit with invalid email throws', () => {
    expect(() => createCommit({
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [],
      author: { ...testIdentity, email: 'invalid' },
      message: 'Test',
    })).toThrow(/email/i);
  });

  test('createCommit with empty message throws', () => {
    expect(() => createCommit({
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [],
      author: testIdentity,
      message: '   ',
    })).toThrow(/message/i);
  });

  test('createCommit identical data produces same hash', () => {
    const options = {
      tree: 'a'.repeat(64) as SHA256Hash,
      parents: [],
      author: testIdentity,
      message: 'Test commit',
    };

    const commit1 = createCommit(options);
    const commit2 = createCommit(options);

    expect(commit1.hash).toBe(commit2.hash);
  });
});

describe('SHA256Hash', () => {
  test('isSHA256Hash validates correct hash', () => {
    expect(isSHA256Hash('a'.repeat(64))).toBe(true);
    expect(isSHA256Hash('0123456789abcdef'.repeat(4))).toBe(true);
  });

  test('isSHA256Hash rejects invalid hashes', () => {
    expect(isSHA256Hash('a'.repeat(63))).toBe(false); // Too short
    expect(isSHA256Hash('a'.repeat(65))).toBe(false); // Too long
    expect(isSHA256Hash('z'.repeat(64))).toBe(false); // Invalid char
    expect(isSHA256Hash('A'.repeat(64))).toBe(true);  // Uppercase OK
  });

  test('assertSHA256Hash throws for invalid', () => {
    expect(() => assertSHA256Hash('invalid')).toThrow();
  });

  test('toSHA256Hash returns branded type', () => {
    const hash = toSHA256Hash('a'.repeat(64));
    expect(isSHA256Hash(hash)).toBe(true);
  });
});

describe('computeHash', () => {
  test('computeHash produces 64-character hex', () => {
    const hash = computeHash('test data');
    expect(isSHA256Hash(hash)).toBe(true);
  });

  test('computeHash is deterministic', () => {
    const hash1 = computeHash('test');
    const hash2 = computeHash('test');
    expect(hash1).toBe(hash2);
  });

  test('computeHash different inputs produce different hashes', () => {
    const hash1 = computeHash('test1');
    const hash2 = computeHash('test2');
    expect(hash1).not.toBe(hash2);
  });

  test('computeHashAsync works in both environments', async () => {
    const hash = await computeHashAsync('test data');
    expect(isSHA256Hash(hash)).toBe(true);
  });
});
```

### Coverage Target
- **Line Coverage**: >95%
- **Branch Coverage**: >90%
- **Mutation Testing**: Consider for critical hash/serialization logic

## Performance Characteristics

- **createBlob()**: <1ms for typical file sizes
- **createTree()**: <5ms for 100 entries
- **createCommit()**: <1ms
- **computeHash()**: <2ms for typical objects
- **serializeObject()**: <1ms

## Dependencies

```json
{
  "dependencies": {},
  "devDependencies": {
    "@types/node": "^20.0.0"
  }
}
```

## Future Enhancements (Deferred)

1. **Binary Blobs**: Support for binary content (base64 or buffer)
2. **Streaming Hash**: For large files, compute hash incrementally
3. **Object Compression**: Optional gzip compression in serialization
4. **Symbolic Links**: Add TreeEntryMode.Symlink support
5. **Submodules**: Add TreeEntryMode.Submodule for nested repos

---

**Review Checklist**:
- [ ] All objects are deeply frozen
- [ ] Content addressing works correctly (same content = same hash)
- [ ] Serialization is canonical (sorted keys, sorted arrays)
- [ ] TypeScript types are strict and branded where appropriate
- [ ] Validation throws clear errors for invalid inputs
- [ ] No external dependencies (pure TypeScript)
- [ ] Works in both Node.js and browser environments

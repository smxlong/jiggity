# Storage Subsystem Architecture

**Version**: 1.0.0  
**Date**: January 15, 2026  
**Subsystem**: Storage  
**Dependencies**: Core Data Model

## Purpose

The Storage Subsystem provides a pluggable abstraction for persisting and retrieving content-addressed version control objects (Blobs, Trees, Commits). It supports multiple backend implementations while maintaining a consistent interface.

## Responsibilities

1. **Abstract Storage Interface**: Define the contract all storage backends must implement
2. **Object Persistence**: Store immutable objects by their content hash (SHA-256)
3. **Object Retrieval**: Retrieve objects by hash with efficient lookup
4. **Batch Operations**: Support bulk read/write for performance
5. **Backend Implementations**: Provide three storage backends:
   - **InMemoryStorage**: Fast, volatile storage for testing and ephemeral use
   - **IndexedDBStorage**: Browser-based persistent storage
   - **FilesystemStorage**: Node.js file-based persistent storage
6. **Code Sharing**: Maximize shared logic between backends
7. **Error Handling**: Consistent error reporting across backends

## Non-Responsibilities

- Object validation (handled by Core Data Model)
- Content hashing (handled by Core Data Model)
- Compression (deferred to future optimization)
- Garbage collection (deferred to v0.2+)
- Encryption (deferred to v0.3+)

## Architecture

### Interface: StorageBackend

```typescript
/**
 * Abstract interface for all storage backends.
 * Implementations must be thread-safe for concurrent reads.
 */
export interface StorageBackend {
  /**
   * Store an object by its content hash.
   * @param hash - SHA-256 hash of the object (hex string)
   * @param data - Serialized object data
   * @throws StorageError if write fails
   */
  put(hash: string, data: string): Promise<void>;

  /**
   * Retrieve an object by its content hash.
   * @param hash - SHA-256 hash to retrieve
   * @returns Serialized object data, or null if not found
   * @throws StorageError if read fails
   */
  get(hash: string): Promise<string | null>;

  /**
   * Check if an object exists without retrieving it.
   * @param hash - SHA-256 hash to check
   * @returns true if object exists
   */
  has(hash: string): Promise<boolean>;

  /**
   * Delete an object by hash (used for GC, future feature).
   * @param hash - SHA-256 hash to delete
   * @returns true if deleted, false if not found
   */
  delete(hash: string): Promise<boolean>;

  /**
   * Store multiple objects in a single batch operation.
   * @param entries - Array of [hash, data] tuples
   * @throws StorageError if any write fails (atomic if supported)
   */
  putBatch(entries: Array<[string, string]>): Promise<void>;

  /**
   * Retrieve multiple objects in a single batch operation.
   * @param hashes - Array of hashes to retrieve
   * @returns Map of hash -> data (missing hashes are omitted)
   */
  getBatch(hashes: string[]): Promise<Map<string, string>>;

  /**
   * List all object hashes in storage (for debugging/GC).
   * Warning: May be slow for large repositories.
   * @returns Array of all stored hashes
   */
  listHashes(): Promise<string[]>;

  /**
   * Close the storage backend and release resources.
   * After calling close(), no further operations are allowed.
   */
  close(): Promise<void>;

  /**
   * Get storage backend metadata (implementation, version, etc.)
   */
  getMetadata(): StorageMetadata;
}

export interface StorageMetadata {
  type: 'memory' | 'indexeddb' | 'filesystem';
  version: string;
  readonly: boolean;
  maxObjectSize?: number; // bytes, if applicable
}

export class StorageError extends Error {
  constructor(
    message: string,
    public readonly code: 'NOT_FOUND' | 'WRITE_FAILED' | 'READ_FAILED' | 'CLOSED',
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'StorageError';
  }
}
```

### Shared Base Class: AbstractStorageBackend

To maximize code reuse, we provide an abstract base class that implements common logic:

```typescript
/**
 * Base class for storage backends providing shared functionality.
 * Subclasses only need to implement primitive operations.
 */
export abstract class AbstractStorageBackend implements StorageBackend {
  protected closed = false;

  // Abstract methods that implementations must provide
  protected abstract doPut(hash: string, data: string): Promise<void>;
  protected abstract doGet(hash: string): Promise<string | null>;
  protected abstract doHas(hash: string): Promise<boolean>;
  protected abstract doDelete(hash: string): Promise<boolean>;
  protected abstract doListHashes(): Promise<string[]>;
  protected abstract doClose(): Promise<void>;
  protected abstract getBackendMetadata(): Omit<StorageMetadata, 'version'>;

  // Public API with shared logic (closed check, validation)
  async put(hash: string, data: string): Promise<void> {
    this.assertOpen();
    this.validateHash(hash);
    await this.doPut(hash, data);
  }

  async get(hash: string): Promise<string | null> {
    this.assertOpen();
    this.validateHash(hash);
    return this.doGet(hash);
  }

  async has(hash: string): Promise<boolean> {
    this.assertOpen();
    this.validateHash(hash);
    return this.doHas(hash);
  }

  async delete(hash: string): Promise<boolean> {
    this.assertOpen();
    this.validateHash(hash);
    return this.doDelete(hash);
  }

  // Default batch implementations (can be overridden for optimization)
  async putBatch(entries: Array<[string, string]>): Promise<void> {
    this.assertOpen();
    for (const [hash, data] of entries) {
      await this.put(hash, data);
    }
  }

  async getBatch(hashes: string[]): Promise<Map<string, string>> {
    this.assertOpen();
    const result = new Map<string, string>();
    for (const hash of hashes) {
      const data = await this.get(hash);
      if (data !== null) {
        result.set(hash, data);
      }
    }
    return result;
  }

  async listHashes(): Promise<string[]> {
    this.assertOpen();
    return this.doListHashes();
  }

  async close(): Promise<void> {
    if (!this.closed) {
      await this.doClose();
      this.closed = true;
    }
  }

  getMetadata(): StorageMetadata {
    return {
      ...this.getBackendMetadata(),
      version: '1.0.0',
    };
  }

  // Shared helper methods
  private assertOpen(): void {
    if (this.closed) {
      throw new StorageError('Storage backend is closed', 'CLOSED');
    }
  }

  private validateHash(hash: string): void {
    if (!/^[0-9a-f]{64}$/i.test(hash)) {
      throw new StorageError(
        `Invalid SHA-256 hash: ${hash}`,
        'READ_FAILED'
      );
    }
  }
}
```

## Implementation: InMemoryStorage

```typescript
/**
 * In-memory storage backend using a Map.
 * Fast but volatile - data is lost when process exits.
 * Ideal for testing and ephemeral repositories.
 */
export class InMemoryStorage extends AbstractStorageBackend {
  private store: Map<string, string> = new Map();

  protected async doPut(hash: string, data: string): Promise<void> {
    this.store.set(hash, data);
  }

  protected async doGet(hash: string): Promise<string | null> {
    return this.store.get(hash) ?? null;
  }

  protected async doHas(hash: string): Promise<boolean> {
    return this.store.has(hash);
  }

  protected async doDelete(hash: string): Promise<boolean> {
    return this.store.delete(hash);
  }

  protected async doListHashes(): Promise<string[]> {
    return Array.from(this.store.keys());
  }

  protected async doClose(): Promise<void> {
    this.store.clear();
  }

  protected getBackendMetadata(): Omit<StorageMetadata, 'version'> {
    return {
      type: 'memory',
      readonly: false,
    };
  }

  // Optimized batch operations for in-memory
  async putBatch(entries: Array<[string, string]>): Promise<void> {
    this.assertOpen();
    for (const [hash, data] of entries) {
      this.validateHash(hash);
      this.store.set(hash, data);
    }
  }

  async getBatch(hashes: string[]): Promise<Map<string, string>> {
    this.assertOpen();
    const result = new Map<string, string>();
    for (const hash of hashes) {
      this.validateHash(hash);
      const data = this.store.get(hash);
      if (data !== undefined) {
        result.set(hash, data);
      }
    }
    return result;
  }
}
```

## Implementation: IndexedDBStorage

```typescript
/**
 * Browser-based persistent storage using IndexedDB.
 * Survives page reloads and browser restarts.
 * 
 * Database structure:
 * - Database name: "jigitty_{repoId}"
 * - Object store: "objects" with keyPath "hash"
 */
export class IndexedDBStorage extends AbstractStorageBackend {
  private db: IDBDatabase | null = null;
  private readonly dbName: string;
  private readonly storeName = 'objects';

  constructor(private readonly repoId: string) {
    super();
    this.dbName = `jigitty_${repoId}`;
  }

  /**
   * Initialize the IndexedDB connection.
   * Must be called before any operations.
   */
  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onerror = () => {
        reject(new StorageError(
          'Failed to open IndexedDB',
          'WRITE_FAILED',
          request.error ?? undefined
        ));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'hash' });
        }
      };
    });
  }

  protected async doPut(hash: string, data: string): Promise<void> {
    if (!this.db) throw new StorageError('Database not initialized', 'WRITE_FAILED');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const request = store.put({ hash, data });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(
        new StorageError('Failed to write object', 'WRITE_FAILED', request.error ?? undefined)
      );
    });
  }

  protected async doGet(hash: string): Promise<string | null> {
    if (!this.db) throw new StorageError('Database not initialized', 'READ_FAILED');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.get(hash);

      request.onsuccess = () => {
        const record = request.result;
        resolve(record ? record.data : null);
      };
      request.onerror = () => reject(
        new StorageError('Failed to read object', 'READ_FAILED', request.error ?? undefined)
      );
    });
  }

  protected async doHas(hash: string): Promise<boolean> {
    if (!this.db) throw new StorageError('Database not initialized', 'READ_FAILED');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.count(hash);

      request.onsuccess = () => resolve(request.result > 0);
      request.onerror = () => reject(
        new StorageError('Failed to check object', 'READ_FAILED', request.error ?? undefined)
      );
    });
  }

  protected async doDelete(hash: string): Promise<boolean> {
    if (!this.db) throw new StorageError('Database not initialized', 'WRITE_FAILED');

    const exists = await this.doHas(hash);
    if (!exists) return false;

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const request = store.delete(hash);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(
        new StorageError('Failed to delete object', 'WRITE_FAILED', request.error ?? undefined)
      );
    });
  }

  protected async doListHashes(): Promise<string[]> {
    if (!this.db) throw new StorageError('Database not initialized', 'READ_FAILED');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.getAllKeys();

      request.onsuccess = () => resolve(request.result as string[]);
      request.onerror = () => reject(
        new StorageError('Failed to list objects', 'READ_FAILED', request.error ?? undefined)
      );
    });
  }

  protected async doClose(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  protected getBackendMetadata(): Omit<StorageMetadata, 'version'> {
    return {
      type: 'indexeddb',
      readonly: false,
    };
  }

  // Optimized batch operations using transaction
  async putBatch(entries: Array<[string, string]>): Promise<void> {
    if (!this.db) throw new StorageError('Database not initialized', 'WRITE_FAILED');
    this.assertOpen();

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);

      for (const [hash, data] of entries) {
        this.validateHash(hash);
        store.put({ hash, data });
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(
        new StorageError('Batch write failed', 'WRITE_FAILED', tx.error ?? undefined)
      );
    });
  }
}
```

## Implementation: FilesystemStorage

```typescript
/**
 * Node.js filesystem-based persistent storage.
 * Objects are stored in a directory structure: {repoPath}/objects/ab/cd1234...
 * 
 * Directory structure:
 * - {repoPath}/objects/ab/abcd1234ef... (first 2 chars of hash as subdirectory)
 */
export class FilesystemStorage extends AbstractStorageBackend {
  private readonly objectsDir: string;

  constructor(private readonly repoPath: string) {
    super();
    this.objectsDir = path.join(repoPath, 'objects');
  }

  /**
   * Initialize the filesystem storage structure.
   * Creates necessary directories.
   */
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.objectsDir, { recursive: true });
    } catch (err) {
      throw new StorageError(
        'Failed to create objects directory',
        'WRITE_FAILED',
        err as Error
      );
    }
  }

  private getObjectPath(hash: string): string {
    // Use first 2 chars as subdirectory (like Git)
    const prefix = hash.substring(0, 2);
    const filename = hash.substring(2);
    return path.join(this.objectsDir, prefix, filename);
  }

  protected async doPut(hash: string, data: string): Promise<void> {
    const objectPath = this.getObjectPath(hash);
    const dir = path.dirname(objectPath);

    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(objectPath, data, 'utf8');
    } catch (err) {
      throw new StorageError(
        `Failed to write object ${hash}`,
        'WRITE_FAILED',
        err as Error
      );
    }
  }

  protected async doGet(hash: string): Promise<string | null> {
    const objectPath = this.getObjectPath(hash);

    try {
      return await fs.readFile(objectPath, 'utf8');
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        return null;
      }
      throw new StorageError(
        `Failed to read object ${hash}`,
        'READ_FAILED',
        err
      );
    }
  }

  protected async doHas(hash: string): Promise<boolean> {
    const objectPath = this.getObjectPath(hash);

    try {
      await fs.access(objectPath);
      return true;
    } catch {
      return false;
    }
  }

  protected async doDelete(hash: string): Promise<boolean> {
    const objectPath = this.getObjectPath(hash);

    try {
      await fs.unlink(objectPath);
      return true;
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        return false;
      }
      throw new StorageError(
        `Failed to delete object ${hash}`,
        'WRITE_FAILED',
        err
      );
    }
  }

  protected async doListHashes(): Promise<string[]> {
    const hashes: string[] = [];

    try {
      const prefixes = await fs.readdir(this.objectsDir);

      for (const prefix of prefixes) {
        const prefixDir = path.join(this.objectsDir, prefix);
        const stat = await fs.stat(prefixDir);

        if (stat.isDirectory() && /^[0-9a-f]{2}$/.test(prefix)) {
          const files = await fs.readdir(prefixDir);
          for (const file of files) {
            if (/^[0-9a-f]{62}$/.test(file)) {
              hashes.push(prefix + file);
            }
          }
        }
      }
    } catch (err) {
      throw new StorageError(
        'Failed to list objects',
        'READ_FAILED',
        err as Error
      );
    }

    return hashes;
  }

  protected async doClose(): Promise<void> {
    // No resources to clean up for filesystem
  }

  protected getBackendMetadata(): Omit<StorageMetadata, 'version'> {
    return {
      type: 'filesystem',
      readonly: false,
    };
  }
}
```

## Storage Backend Factory

```typescript
/**
 * Factory for creating storage backend instances.
 */
export class StorageFactory {
  static createMemory(): InMemoryStorage {
    return new InMemoryStorage();
  }

  static async createIndexedDB(repoId: string): Promise<IndexedDBStorage> {
    const storage = new IndexedDBStorage(repoId);
    await storage.initialize();
    return storage;
  }

  static async createFilesystem(repoPath: string): Promise<FilesystemStorage> {
    const storage = new FilesystemStorage(repoPath);
    await storage.initialize();
    return storage;
  }

  /**
   * Auto-detect and create appropriate storage backend for the environment.
   */
  static async createDefault(config?: {
    repoId?: string;
    repoPath?: string;
  }): Promise<StorageBackend> {
    // Browser environment
    if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
      return this.createIndexedDB(config?.repoId ?? 'default');
    }

    // Node.js environment
    if (typeof process !== 'undefined' && process.versions?.node) {
      return this.createFilesystem(config?.repoPath ?? '.jigitty');
    }

    // Fallback to in-memory
    return this.createMemory();
  }
}
```

## Testing Strategy

### Unit Tests (tests/storage/)

Each backend gets comprehensive unit tests with identical test suites:

```typescript
describe.each([
  ['InMemory', () => new InMemoryStorage()],
  ['IndexedDB', async () => {
    const storage = new IndexedDBStorage('test');
    await storage.initialize();
    return storage;
  }],
  ['Filesystem', async () => {
    const storage = new FilesystemStorage('/tmp/jigitty-test');
    await storage.initialize();
    return storage;
  }],
])('%s Storage Backend', (name, createStorage) => {
  let storage: StorageBackend;

  beforeEach(async () => {
    storage = await createStorage();
  });

  afterEach(async () => {
    await storage.close();
  });

  test('put and get object', async () => {
    const hash = 'a'.repeat(64);
    const data = '{"type":"blob","content":"test"}';

    await storage.put(hash, data);
    const retrieved = await storage.get(hash);

    expect(retrieved).toBe(data);
  });

  test('get non-existent object returns null', async () => {
    const result = await storage.get('b'.repeat(64));
    expect(result).toBeNull();
  });

  test('has returns true for existing object', async () => {
    const hash = 'c'.repeat(64);
    await storage.put(hash, 'data');
    expect(await storage.has(hash)).toBe(true);
  });

  test('has returns false for non-existent object', async () => {
    expect(await storage.has('d'.repeat(64))).toBe(false);
  });

  test('delete removes object', async () => {
    const hash = 'e'.repeat(64);
    await storage.put(hash, 'data');
    const deleted = await storage.delete(hash);

    expect(deleted).toBe(true);
    expect(await storage.has(hash)).toBe(false);
  });

  test('delete non-existent returns false', async () => {
    const deleted = await storage.delete('f'.repeat(64));
    expect(deleted).toBe(false);
  });

  test('putBatch stores multiple objects', async () => {
    const entries: Array<[string, string]> = [
      ['1'.repeat(64), 'data1'],
      ['2'.repeat(64), 'data2'],
      ['3'.repeat(64), 'data3'],
    ];

    await storage.putBatch(entries);

    for (const [hash, data] of entries) {
      expect(await storage.get(hash)).toBe(data);
    }
  });

  test('getBatch retrieves multiple objects', async () => {
    await storage.put('1'.repeat(64), 'data1');
    await storage.put('2'.repeat(64), 'data2');

    const result = await storage.getBatch([
      '1'.repeat(64),
      '2'.repeat(64),
      '9'.repeat(64), // non-existent
    ]);

    expect(result.size).toBe(2);
    expect(result.get('1'.repeat(64))).toBe('data1');
    expect(result.get('2'.repeat(64))).toBe('data2');
    expect(result.has('9'.repeat(64))).toBe(false);
  });

  test('listHashes returns all stored hashes', async () => {
    await storage.put('a'.repeat(64), 'data1');
    await storage.put('b'.repeat(64), 'data2');

    const hashes = await storage.listHashes();

    expect(hashes).toHaveLength(2);
    expect(hashes).toContain('a'.repeat(64));
    expect(hashes).toContain('b'.repeat(64));
  });

  test('operations after close throw error', async () => {
    await storage.close();

    await expect(storage.get('a'.repeat(64))).rejects.toThrow(StorageError);
    await expect(storage.put('a'.repeat(64), 'data')).rejects.toThrow(StorageError);
  });

  test('invalid hash format throws error', async () => {
    await expect(storage.put('invalid', 'data')).rejects.toThrow(StorageError);
    await expect(storage.get('invalid')).rejects.toThrow(StorageError);
  });

  test('getMetadata returns correct type', () => {
    const metadata = storage.getMetadata();
    expect(['memory', 'indexeddb', 'filesystem']).toContain(metadata.type);
    expect(metadata.version).toBe('1.0.0');
  });
});
```

### Coverage Target
- **Line Coverage**: >95% (storage is critical infrastructure)
- **Branch Coverage**: >90%
- **All error paths tested**: Including I/O failures, closed backend, invalid hashes

## Performance Characteristics

### Expected Performance (Baseline)
- **put()**: <5ms (memory), <10ms (IndexedDB), <15ms (filesystem)
- **get()**: <3ms (memory), <8ms (IndexedDB), <10ms (filesystem)
- **putBatch(100)**: <50ms (memory), <100ms (IndexedDB), <200ms (filesystem)
- **getBatch(100)**: <30ms (memory), <80ms (IndexedDB), <150ms (filesystem)

### Optimization Opportunities
1. **LRU Cache**: Add optional caching layer for frequently accessed objects
2. **Batch Coalescing**: Automatically batch rapid put() calls
3. **Compression**: Optional gzip compression for filesystem backend
4. **Parallel I/O**: Use Promise.all() more aggressively in batch operations

## Dependencies

### External Libraries
```json
{
  "dependencies": {},
  "devDependencies": {
    "@types/node": "^20.0.0",
    "fake-indexeddb": "^5.0.0"  // For IndexedDB testing in Node
  }
}
```

### Runtime Requirements
- **Node.js**: 18+ (for `fs/promises`)
- **Browser**: Support for IndexedDB (all modern browsers)
- **TypeScript**: 5.x with ESM output

## Future Enhancements (Deferred)

1. **Garbage Collection**: Track object references, delete unreachable objects
2. **Compression**: Optional transparent compression (especially for filesystem)
3. **Encryption**: Optional at-rest encryption with key management
4. **Cloud Backends**: S3, Azure Blob, Google Cloud Storage
5. **Synchronization**: Efficient sync protocol between backends
6. **Partial Objects**: Stream large objects in chunks

## Open Questions

1. **Filesystem subdirectory structure**: Stick with Git's 2-char prefix or use deeper nesting?
2. **IndexedDB quota handling**: How to handle quota exceeded errors?
3. **Concurrent writes**: Do we need locking for filesystem backend?
4. **Object format versioning**: How to handle storage format migrations?

---

**Review Checklist**:
- [ ] Interface is minimal and focused
- [ ] All three backends share maximum code via AbstractStorageBackend
- [ ] Error handling is consistent across backends
- [ ] Test suite covers all backends identically
- [ ] Dependencies are minimal (no heavy libraries)
- [ ] Future extensibility preserved (new backends can be added)

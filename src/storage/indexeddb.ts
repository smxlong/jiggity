/**
 * IndexedDB Storage Backend
 * 
 * Browser-based persistent storage using IndexedDB.
 * Survives page reloads and browser restarts.
 * Uses fake-indexeddb for Node.js testing.
 */

import { AbstractStorageBackend } from './abstract.js';
import { StorageError, StorageMetadata } from './backend.js';

/**
 * IndexedDB storage backend for browsers.
 * 
 * Features:
 * - Persistent: survives page reloads and browser restarts
 * - Efficient: batch operations use transactions
 * - Standard: IndexedDB is supported by all modern browsers
 * - Testable: uses fake-indexeddb in Node.js
 * 
 * Database structure:
 * - Database name: "jigitty_{repoId}"
 * - Object store: "objects" with keyPath "hash"
 * - Records: { hash: string, data: string }
 * 
 * Ideal for:
 * - Browser-based applications
 * - Progressive Web Apps (PWAs)
 * - Offline-first apps
 * - Visual effects generator (primary use case)
 */
export class IndexedDBStorage extends AbstractStorageBackend {
  private db: IDBDatabase | null = null;
  private readonly dbName: string;
  private readonly storeName = 'objects';

  constructor(repoId: string) {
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
    if (!this.db) {
      throw new StorageError('Database not initialized', 'WRITE_FAILED');
    }

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const request = store.put({ hash, data });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(
        new StorageError(
          'Failed to write object',
          'WRITE_FAILED',
          request.error ?? undefined
        )
      );
    });
  }

  protected async doGet(hash: string): Promise<string | null> {
    if (!this.db) {
      throw new StorageError('Database not initialized', 'READ_FAILED');
    }

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.get(hash);

      request.onsuccess = () => {
        const record = request.result;
        resolve(record ? record.data : null);
      };
      request.onerror = () => reject(
        new StorageError(
          'Failed to read object',
          'READ_FAILED',
          request.error ?? undefined
        )
      );
    });
  }

  protected async doHas(hash: string): Promise<boolean> {
    if (!this.db) {
      throw new StorageError('Database not initialized', 'READ_FAILED');
    }

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.count(hash);

      request.onsuccess = () => resolve(request.result > 0);
      request.onerror = () => reject(
        new StorageError(
          'Failed to check object',
          'READ_FAILED',
          request.error ?? undefined
        )
      );
    });
  }

  protected async doDelete(hash: string): Promise<boolean> {
    if (!this.db) {
      throw new StorageError('Database not initialized', 'WRITE_FAILED');
    }

    // Check if exists first
    const exists = await this.doHas(hash);
    if (!exists) return false;

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const request = store.delete(hash);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(
        new StorageError(
          'Failed to delete object',
          'WRITE_FAILED',
          request.error ?? undefined
        )
      );
    });
  }

  protected async doListHashes(): Promise<string[]> {
    if (!this.db) {
      throw new StorageError('Database not initialized', 'READ_FAILED');
    }

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.getAllKeys();

      request.onsuccess = () => resolve(request.result as string[]);
      request.onerror = () => reject(
        new StorageError(
          'Failed to list objects',
          'READ_FAILED',
          request.error ?? undefined
        )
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

  /**
   * Optimized batch put using a single transaction.
   * More efficient than sequential puts for IndexedDB.
   */
  async putBatch(entries: Array<[string, string]>): Promise<void> {
    // Check if closed first (before db check)
    if ((this as any).closed) {
      throw new StorageError('Storage backend is closed', 'CLOSED');
    }
    
    if (!this.db) {
      throw new StorageError('Database not initialized', 'WRITE_FAILED');
    }

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);

      for (const [hash, data] of entries) {
        // Validate hash inline (can't call private method from parent)
        if (!/^[0-9a-f]{64}$/i.test(hash)) {
          reject(new StorageError(
            `Invalid SHA-256 hash: ${hash}`,
            'READ_FAILED'
          ));
          return;
        }
        store.put({ hash, data });
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(
        new StorageError(
          'Batch write failed',
          'WRITE_FAILED',
          tx.error ?? undefined
        )
      );
    });
  }
}

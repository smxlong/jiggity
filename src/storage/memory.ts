/**
 * In-Memory Storage Backend
 * 
 * Fast, volatile storage using a JavaScript Map.
 * Data is lost when process exits or storage is closed.
 * Ideal for testing and ephemeral repositories.
 */

import { AbstractStorageBackend } from './abstract.js';
import { StorageMetadata } from './backend.js';

/**
 * In-memory storage backend using a Map.
 * 
 * Features:
 * - Ultra-fast: synchronous operations wrapped in Promises
 * - Volatile: data lost on close() or process exit
 * - No initialization required
 * - Thread-safe (JavaScript is single-threaded)
 * 
 * Ideal for:
 * - Unit tests
 * - Temporary/ephemeral repositories
 * - Performance benchmarking
 * - Development/debugging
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
}

/**
 * Abstract Storage Backend Base Class
 * 
 * Provides shared functionality for all storage backends:
 * - Closed state management
 * - Hash validation
 * - Default batch operation implementations
 * 
 * Subclasses only need to implement primitive operations (doPut, doGet, etc.)
 */

import { StorageBackend, StorageError, StorageMetadata } from './backend.js';

/**
 * Base class for storage backends providing shared functionality.
 * 
 * Implements the StorageBackend interface with common logic like:
 * - Checking if backend is closed before operations
 * - Validating SHA-256 hash format
 * - Default batch operation implementations
 * 
 * Subclasses implement abstract protected methods for actual storage operations.
 */
export abstract class AbstractStorageBackend implements StorageBackend {
  /** Track if storage has been closed */
  protected closed = false;

  // ========== Abstract Methods (Implementations Must Provide) ==========

  /**
   * Store an object (without validation/checks).
   * @param hash - Valid SHA-256 hash (already validated)
   * @param data - Serialized object data
   */
  protected abstract doPut(hash: string, data: string): Promise<void>;

  /**
   * Retrieve an object (without validation/checks).
   * @param hash - Valid SHA-256 hash (already validated)
   * @returns Object data or null if not found
   */
  protected abstract doGet(hash: string): Promise<string | null>;

  /**
   * Check if object exists (without validation/checks).
   * @param hash - Valid SHA-256 hash (already validated)
   */
  protected abstract doHas(hash: string): Promise<boolean>;

  /**
   * Delete an object (without validation/checks).
   * @param hash - Valid SHA-256 hash (already validated)
   * @returns true if deleted, false if not found
   */
  protected abstract doDelete(hash: string): Promise<boolean>;

  /**
   * List all stored hashes (without validation/checks).
   */
  protected abstract doListHashes(): Promise<string[]>;

  /**
   * Close backend and release resources.
   */
  protected abstract doClose(): Promise<void>;

  /**
   * Get backend-specific metadata (type, readonly, etc.)
   * Version is automatically added by base class.
   */
  protected abstract getBackendMetadata(): Omit<StorageMetadata, 'version'>;

  // ========== Public API (Shared Logic) ==========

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

  /**
   * Default batch implementation: sequential puts.
   * Subclasses can override for optimized batch operations.
   */
  async putBatch(entries: Array<[string, string]>): Promise<void> {
    this.assertOpen();
    for (const [hash, data] of entries) {
      this.validateHash(hash);
      await this.doPut(hash, data);
    }
  }

  /**
   * Default batch implementation: sequential gets.
   * Subclasses can override for optimized batch operations.
   */
  async getBatch(hashes: string[]): Promise<Map<string, string>> {
    this.assertOpen();
    const result = new Map<string, string>();
    
    for (const hash of hashes) {
      this.validateHash(hash);
      const data = await this.doGet(hash);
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

  // ========== Helper Methods ==========

  /**
   * Throw if storage backend has been closed.
   */
  private assertOpen(): void {
    if (this.closed) {
      throw new StorageError('Storage backend is closed', 'CLOSED');
    }
  }

  /**
   * Validate SHA-256 hash format (64 hex characters, case-insensitive).
   */
  private validateHash(hash: string): void {
    if (!/^[0-9a-f]{64}$/i.test(hash)) {
      throw new StorageError(
        `Invalid SHA-256 hash: ${hash}`,
        'READ_FAILED'
      );
    }
  }
}

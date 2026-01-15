/**
 * Storage Backend Interface and Types
 * 
 * Defines the contract all storage backends must implement for
 * content-addressed object storage.
 */

/**
 * Storage error codes for specific failure scenarios.
 */
export type StorageErrorCode = 
  | 'NOT_FOUND'      // Object not found
  | 'WRITE_FAILED'   // Write operation failed
  | 'READ_FAILED'    // Read operation failed
  | 'CLOSED';        // Backend has been closed

/**
 * Error thrown by storage operations.
 */
export class StorageError extends Error {
  public readonly code: StorageErrorCode;
  public readonly cause?: Error;

  constructor(message: string, code: StorageErrorCode, cause?: Error) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    
    // Only assign cause if it's defined (exact optional property types)
    if (cause !== undefined) {
      this.cause = cause;
    }

    // Maintain proper stack trace in V8
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, StorageError);
    }
  }
}

/**
 * Storage backend metadata.
 */
export interface StorageMetadata {
  /** Backend type identifier */
  type: 'memory' | 'indexeddb' | 'filesystem';
  
  /** Storage subsystem version */
  version: string;
  
  /** Whether the storage is read-only */
  readonly: boolean;
  
  /** Maximum object size in bytes (if applicable) */
  maxObjectSize?: number;
}

/**
 * Abstract interface for all storage backends.
 * 
 * Storage backends provide content-addressed object storage where
 * objects are keyed by their SHA-256 hash (64 hex characters).
 * 
 * All methods are async to support both synchronous (in-memory) and
 * asynchronous (IndexedDB, filesystem) implementations.
 * 
 * Implementations must be safe for concurrent reads.
 */
export interface StorageBackend {
  /**
   * Store an object by its content hash.
   * If an object with the same hash exists, it is overwritten.
   * 
   * @param hash - SHA-256 hash of the object (64 hex characters)
   * @param data - Serialized object data
   * @throws {StorageError} If write fails or backend is closed
   */
  put(hash: string, data: string): Promise<void>;

  /**
   * Retrieve an object by its content hash.
   * 
   * @param hash - SHA-256 hash to retrieve
   * @returns Serialized object data, or null if not found
   * @throws {StorageError} If read fails or backend is closed
   */
  get(hash: string): Promise<string | null>;

  /**
   * Check if an object exists without retrieving it.
   * More efficient than get() when you only need existence check.
   * 
   * @param hash - SHA-256 hash to check
   * @returns true if object exists
   * @throws {StorageError} If backend is closed
   */
  has(hash: string): Promise<boolean>;

  /**
   * Delete an object by hash.
   * Used for garbage collection (future feature).
   * 
   * @param hash - SHA-256 hash to delete
   * @returns true if object was deleted, false if not found
   * @throws {StorageError} If delete fails or backend is closed
   */
  delete(hash: string): Promise<boolean>;

  /**
   * Store multiple objects in a single batch operation.
   * May be more efficient than multiple put() calls.
   * 
   * @param entries - Array of [hash, data] tuples
   * @throws {StorageError} If any write fails or backend is closed
   */
  putBatch(entries: Array<[string, string]>): Promise<void>;

  /**
   * Retrieve multiple objects in a single batch operation.
   * May be more efficient than multiple get() calls.
   * 
   * @param hashes - Array of hashes to retrieve
   * @returns Map of hash -> data (missing hashes are omitted)
   * @throws {StorageError} If backend is closed
   */
  getBatch(hashes: string[]): Promise<Map<string, string>>;

  /**
   * List all object hashes in storage.
   * Warning: May be slow for large repositories.
   * Primarily for debugging and garbage collection.
   * 
   * @returns Array of all stored hashes
   * @throws {StorageError} If backend is closed
   */
  listHashes(): Promise<string[]>;

  /**
   * Close the storage backend and release resources.
   * After calling close(), no further operations are allowed.
   * Calling close() multiple times is safe (idempotent).
   */
  close(): Promise<void>;

  /**
   * Get storage backend metadata.
   * 
   * @returns Metadata about the storage backend
   */
  getMetadata(): StorageMetadata;
}

/**
 * StorageBackend: Abstract interface for pluggable storage
 * - Content-addressed storage (get/put by ID)
 * - Async operations for I/O
 * - Supports blobs, trees, and commits
 */
export interface StorageBackend {
  /**
   * Store an object by its ID
   */
  put(id: string, data: string): Promise<void>;

  /**
   * Retrieve an object by its ID
   */
  get(id: string): Promise<string | null>;

  /**
   * Check if object exists
   */
  has(id: string): Promise<boolean>;

  /**
   * Delete an object (for garbage collection)
   */
  delete(id: string): Promise<void>;

  /**
   * List all stored object IDs
   */
  list(): Promise<string[]>;

  /**
   * Clear all storage
   */
  clear(): Promise<void>;
}

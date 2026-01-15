import { StorageBackend } from './backend.js';

/**
 * MemoryStorage: Simple in-memory storage backend
 * - Fast access for testing and development
 * - No persistence (data lost on process exit)
 * - Good for POC and testing
 */
export class MemoryStorage implements StorageBackend {
  private store: Map<string, string>;

  constructor() {
    this.store = new Map();
  }

  async put(id: string, data: string): Promise<void> {
    this.store.set(id, data);
  }

  async get(id: string): Promise<string | null> {
    return this.store.get(id) ?? null;
  }

  async has(id: string): Promise<boolean> {
    return this.store.has(id);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }

  async list(): Promise<string[]> {
    return Array.from(this.store.keys());
  }

  async clear(): Promise<void> {
    this.store.clear();
  }

  /**
   * Get storage statistics
   */
  getStats(): { count: number; totalSize: number } {
    let totalSize = 0;
    for (const data of this.store.values()) {
      totalSize += data.length;
    }
    return {
      count: this.store.size,
      totalSize,
    };
  }
}

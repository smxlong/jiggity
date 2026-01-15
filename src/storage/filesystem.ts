/**
 * Filesystem Storage Backend
 * 
 * Node.js filesystem-based persistent storage.
 * Objects stored in directory structure: {repoPath}/objects/ab/cd1234...
 * Similar to Git's object storage layout.
 */

import { AbstractStorageBackend } from './abstract.js';
import { StorageError, StorageMetadata } from './backend.js';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Filesystem storage backend for Node.js.
 * 
 * Features:
 * - Persistent: survives process restarts
 * - Git-like structure: 2-char prefix subdirectories
 * - Efficient: parallel I/O for batch operations
 * - Portable: works on Linux, macOS, Windows
 * 
 * Directory structure:
 * ```
 * {repoPath}/
 *   objects/
 *     ab/
 *       cd1234...  (hash abcd1234...)
 *     01/
 *       23456...   (hash 0123456...)
 * ```
 * 
 * Ideal for:
 * - Server-side repositories
 * - Node.js applications
 * - CLI tools
 * - Long-lived repositories
 */
export class FilesystemStorage extends AbstractStorageBackend {
  private readonly objectsDir: string;

  constructor(repoPath: string) {
    super();
    this.objectsDir = path.join(repoPath, 'objects');
  }

  /**
   * Initialize filesystem storage by creating directories.
   * Must be called before any operations.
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

  /**
   * Get filesystem path for a hash.
   * Uses first 2 chars as subdirectory (Git convention).
   */
  private getObjectPath(hash: string): string {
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
        
        let stat;
        try {
          stat = await fs.stat(prefixDir);
        } catch {
          continue; // Skip if can't stat
        }

        if (stat.isDirectory() && /^[0-9a-f]{2}$/i.test(prefix)) {
          const files = await fs.readdir(prefixDir);
          for (const file of files) {
            if (/^[0-9a-f]{62}$/i.test(file)) {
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
    // Directory persists after close
  }

  protected getBackendMetadata(): Omit<StorageMetadata, 'version'> {
    return {
      type: 'filesystem',
      readonly: false,
    };
  }
}

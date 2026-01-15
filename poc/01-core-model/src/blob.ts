import crypto from 'crypto';

/**
 * Blob: Fundamental unit of content storage
 * - Immutable content with content-addressed ID (SHA-256 hash)
 * - Stores raw bytes
 * - Two blobs with same content have same ID (deduplication)
 */
export class Blob {
  readonly id: string;
  readonly content: Buffer;
  readonly size: number;

  constructor(content: Buffer | string) {
    // Convert string to Buffer if needed
    this.content = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf-8');
    this.size = this.content.length;
    
    // Content-addressed ID: SHA-256 hash of content
    this.id = this.computeHash();
  }

  private computeHash(): string {
    const hash = crypto.createHash('sha256');
    hash.update(this.content);
    return hash.digest('hex');
  }

  /**
   * Get content as string (UTF-8)
   */
  asString(): string {
    return this.content.toString('utf-8');
  }

  /**
   * Get content as Buffer
   */
  asBuffer(): Buffer {
    return this.content;
  }

  /**
   * Serialize blob for storage
   */
  serialize(): string {
    return JSON.stringify({
      type: 'blob',
      id: this.id,
      content: this.content.toString('base64'),
      size: this.size,
    });
  }

  /**
   * Deserialize blob from storage
   */
  static deserialize(data: string): Blob {
    const obj = JSON.parse(data);
    if (obj.type !== 'blob') {
      throw new Error(`Expected type 'blob', got '${obj.type}'`);
    }
    const content = Buffer.from(obj.content, 'base64');
    const blob = new Blob(content);
    
    // Verify hash matches
    if (blob.id !== obj.id) {
      throw new Error(`Hash mismatch: expected ${obj.id}, got ${blob.id}`);
    }
    
    return blob;
  }

  /**
   * Compare two blobs for equality
   */
  equals(other: Blob): boolean {
    return this.id === other.id;
  }
}

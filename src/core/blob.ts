import { Buffer } from 'buffer';
import { SHA256Hash } from './types.js';
import { computeHash } from './hash.js';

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
 * 
 * @param content - UTF-8 text content
 * @returns Immutable Blob object
 * @throws Error if content is not a string
 */
export function createBlob(content: string): Blob {
  if (typeof content !== 'string') {
    throw new Error('Blob content must be a string');
  }

  const size = Buffer.byteLength(content, 'utf8');
  
  // Serialize blob for hashing (without hash field)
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
 * Serialize a Blob to JSON string.
 * The serialization excludes the hash field since hash is computed FROM serialization.
 * 
 * @param blob - Blob to serialize
 * @returns JSON string representation
 */
export function serializeBlob(blob: Blob): string {
  return JSON.stringify({
    type: blob.type,
    content: blob.content,
    size: blob.size,
  });
}

/**
 * Deserialize a Blob from JSON string.
 * 
 * @param data - Serialized blob data
 * @returns Blob object with recomputed hash
 * @throws Error if data is invalid or missing required fields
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

  // Recreate blob to recompute hash and ensure immutability
  return createBlob(obj.content);
}

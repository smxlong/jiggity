import { createHash } from 'crypto';
import { SHA256Hash } from './types.js';

/**
 * Type guard to check if a string is a valid SHA-256 hash.
 * @param value - String to validate
 * @returns True if valid SHA-256 hash (64 hex characters)
 */
export function isSHA256Hash(value: string): value is SHA256Hash {
  if (typeof value !== 'string') {
    return false;
  }
  return /^[0-9a-f]{64}$/.test(value);
}

/**
 * Asserts that a string is a valid SHA-256 hash, throws if invalid.
 * @param value - String to validate
 * @throws Error if not a valid SHA-256 hash
 */
export function assertSHA256Hash(value: string): asserts value is SHA256Hash {
  if (!isSHA256Hash(value)) {
    throw new Error(`Invalid SHA-256 hash: ${value}`);
  }
}

/**
 * Converts a string to SHA256Hash after validation.
 * @param value - String to convert
 * @returns SHA256Hash branded type
 * @throws Error if not a valid SHA-256 hash
 */
export function toSHA256Hash(value: string): SHA256Hash {
  assertSHA256Hash(value);
  return value;
}

/**
 * Compute SHA-256 hash of a string (synchronous).
 * Works in Node.js environment only.
 * 
 * @param data - UTF-8 string to hash
 * @returns SHA-256 hash as 64-character hex string
 * @throws Error if data is not a string or if not in Node.js
 */
export function computeHash(data: string): SHA256Hash {
  if (typeof data !== 'string') {
    throw new Error('Data to hash must be a string');
  }

  // Node.js environment
  if (typeof process !== 'undefined' && process.versions?.node) {
    const hash = createHash('sha256');
    hash.update(data, 'utf8');
    return hash.digest('hex') as SHA256Hash;
  }

  // Browser environment - synchronous hashing not available
  throw new Error('Synchronous hashing not available in browser, use computeHashAsync');
}

/**
 * Compute SHA-256 hash of a string (asynchronous).
 * Works in both Node.js and browser environments.
 * 
 * @param data - UTF-8 string to hash
 * @returns Promise resolving to SHA-256 hash as 64-character hex string
 * @throws Error if data is not a string
 */
export async function computeHashAsync(data: string): Promise<SHA256Hash> {
  if (typeof data !== 'string') {
    throw new Error('Data to hash must be a string');
  }

  // Node.js environment - use sync version for consistency
  if (typeof process !== 'undefined' && process.versions?.node) {
    return computeHash(data);
  }

  // Browser environment using SubtleCrypto
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex as SHA256Hash;
  }

  throw new Error('No hash implementation available');
}

// Re-export SHA256Hash type for convenience
export type { SHA256Hash };

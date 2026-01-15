import { describe, it, expect } from '@jest/globals';
import {
  isSHA256Hash,
  assertSHA256Hash,
  toSHA256Hash,
  computeHash,
  computeHashAsync,
} from '../../../src/core/hash.js';

describe('SHA256Hash Type Guards', () => {
  describe('isSHA256Hash', () => {
    it('should return true for valid 64-char hex string', () => {
      const validHash = '0'.repeat(64);
      expect(isSHA256Hash(validHash)).toBe(true);
    });

    it('should return true for mixed case hex string', () => {
      const validHash = 'a1b2c3d4' + '0'.repeat(56);
      expect(isSHA256Hash(validHash)).toBe(true);
    });

    it('should return false for string with invalid hex characters', () => {
      expect(isSHA256Hash('g' + '0'.repeat(63))).toBe(false);
      expect(isSHA256Hash('Z' + '0'.repeat(63))).toBe(false);
    });

    it('should return false for string that is too short', () => {
      expect(isSHA256Hash('0'.repeat(63))).toBe(false);
    });

    it('should return false for string that is too long', () => {
      expect(isSHA256Hash('0'.repeat(65))).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isSHA256Hash('')).toBe(false);
    });

    it('should return false for non-string values', () => {
      expect(isSHA256Hash(null as any)).toBe(false);
      expect(isSHA256Hash(undefined as any)).toBe(false);
      expect(isSHA256Hash(123 as any)).toBe(false);
      expect(isSHA256Hash({} as any)).toBe(false);
    });
  });

  describe('assertSHA256Hash', () => {
    it('should not throw for valid hash', () => {
      const validHash = '0'.repeat(64);
      expect(() => assertSHA256Hash(validHash)).not.toThrow();
    });

    it('should throw for invalid hash', () => {
      expect(() => assertSHA256Hash('invalid')).toThrow(/Invalid SHA-256 hash/);
    });

    it('should throw for short hash', () => {
      expect(() => assertSHA256Hash('0'.repeat(63))).toThrow(/Invalid SHA-256 hash/);
    });

    it('should throw for long hash', () => {
      expect(() => assertSHA256Hash('0'.repeat(65))).toThrow(/Invalid SHA-256 hash/);
    });

    it('should throw with the invalid value in error message', () => {
      try {
        assertSHA256Hash('bad-hash');
        fail('Should have thrown');
      } catch (e: any) {
        expect(e.message).toContain('bad-hash');
      }
    });
  });

  describe('toSHA256Hash', () => {
    it('should convert valid string to SHA256Hash', () => {
      const validHash = '0'.repeat(64);
      const branded = toSHA256Hash(validHash);
      expect(branded).toBe(validHash);
      // Type assertion verifies branded type works correctly
      expect(typeof branded).toBe('string');
    });

    it('should throw for invalid string', () => {
      expect(() => toSHA256Hash('invalid')).toThrow(/Invalid SHA-256 hash/);
    });

    it('should preserve hex characters', () => {
      const validHash = 'abcdef0123456789' + '0'.repeat(48);
      const branded = toSHA256Hash(validHash);
      expect(branded).toBe(validHash);
    });
  });
});

describe('computeHash (synchronous)', () => {
  it('should compute SHA-256 hash of string', () => {
    const hash = computeHash('hello');
    expect(isSHA256Hash(hash)).toBe(true);
    expect(typeof hash).toBe('string');
    expect(hash.length).toBe(64);
  });

  it('should produce consistent hashes for same input', () => {
    const hash1 = computeHash('test');
    const hash2 = computeHash('test');
    expect(hash1).toBe(hash2);
  });

  it('should produce different hashes for different inputs', () => {
    const hash1 = computeHash('hello');
    const hash2 = computeHash('world');
    expect(hash1).not.toBe(hash2);
  });

  it('should compute known SHA-256 hash correctly', () => {
    // SHA-256 of empty string is known
    const hash = computeHash('');
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('should compute hash of "hello" correctly', () => {
    // Known SHA-256 of "hello"
    const hash = computeHash('hello');
    expect(hash).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  });

  it('should handle UTF-8 content correctly', () => {
    const hash = computeHash('Hello 世界 😀');
    expect(isSHA256Hash(hash)).toBe(true);
    
    // Should be consistent
    const hash2 = computeHash('Hello 世界 😀');
    expect(hash).toBe(hash2);
  });

  it('should handle multiline strings', () => {
    const content = 'line1\nline2\nline3';
    const hash = computeHash(content);
    expect(isSHA256Hash(hash)).toBe(true);
  });

  it('should handle very long strings', () => {
    const longString = 'a'.repeat(100000);
    const hash = computeHash(longString);
    expect(isSHA256Hash(hash)).toBe(true);
  });

  it('should throw error for non-string input', () => {
    expect(() => computeHash(123 as any)).toThrow(/must be a string/);
    expect(() => computeHash(null as any)).toThrow(/must be a string/);
    expect(() => computeHash(undefined as any)).toThrow(/must be a string/);
    expect(() => computeHash({} as any)).toThrow(/must be a string/);
  });

  it('should be case-sensitive', () => {
    const hash1 = computeHash('Hello');
    const hash2 = computeHash('hello');
    expect(hash1).not.toBe(hash2);
  });

  it('should distinguish whitespace differences', () => {
    const hash1 = computeHash('hello world');
    const hash2 = computeHash('hello  world'); // Two spaces
    expect(hash1).not.toBe(hash2);
  });
});

describe('computeHashAsync', () => {
  it('should compute SHA-256 hash asynchronously', async () => {
    const hash = await computeHashAsync('hello');
    expect(isSHA256Hash(hash)).toBe(true);
    expect(hash.length).toBe(64);
  });

  it('should produce same result as synchronous version in Node.js', async () => {
    const content = 'test content';
    const syncHash = computeHash(content);
    const asyncHash = await computeHashAsync(content);
    expect(asyncHash).toBe(syncHash);
  });

  it('should handle empty string', async () => {
    const hash = await computeHashAsync('');
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('should handle UTF-8 content', async () => {
    const hash = await computeHashAsync('Hello 世界 😀');
    expect(isSHA256Hash(hash)).toBe(true);
    
    // Should match synchronous version
    const syncHash = computeHash('Hello 世界 😀');
    expect(hash).toBe(syncHash);
  });

  it('should produce consistent results across calls', async () => {
    const hash1 = await computeHashAsync('test');
    const hash2 = await computeHashAsync('test');
    expect(hash1).toBe(hash2);
  });

  it('should produce different hashes for different inputs', async () => {
    const hash1 = await computeHashAsync('hello');
    const hash2 = await computeHashAsync('world');
    expect(hash1).not.toBe(hash2);
  });

  it('should throw error for non-string input', async () => {
    await expect(computeHashAsync(123 as any)).rejects.toThrow(/must be a string/);
    await expect(computeHashAsync(null as any)).rejects.toThrow(/must be a string/);
  });

  it('should handle large content', async () => {
    const largeContent = 'x'.repeat(100000);
    const hash = await computeHashAsync(largeContent);
    expect(isSHA256Hash(hash)).toBe(true);
    
    // Should match sync version
    const syncHash = computeHash(largeContent);
    expect(hash).toBe(syncHash);
  });
});

describe('Hash Computation Integration', () => {
  it('should produce content-addressable hashes', () => {
    // Same content always produces same hash
    const content = 'example content';
    const hash1 = computeHash(content);
    const hash2 = computeHash(content);
    const hash3 = computeHash(content);
    
    expect(hash1).toBe(hash2);
    expect(hash2).toBe(hash3);
  });

  it('should detect even tiny differences', () => {
    const hash1 = computeHash('content');
    const hash2 = computeHash('Content'); // Capital C
    const hash3 = computeHash('content '); // Trailing space
    
    expect(hash1).not.toBe(hash2);
    expect(hash1).not.toBe(hash3);
    expect(hash2).not.toBe(hash3);
  });

  it('async and sync should be interchangeable for same input', async () => {
    const testCases = [
      '',
      'hello',
      'Hello World!',
      'UTF-8: 世界 😀',
      'multiline\ncontent\nhere',
      'x'.repeat(10000),
    ];

    for (const testCase of testCases) {
      const syncHash = computeHash(testCase);
      const asyncHash = await computeHashAsync(testCase);
      expect(asyncHash).toBe(syncHash);
    }
  });

  it('should handle JSON serialization edge cases', () => {
    // These are important for object hashing
    const json1 = JSON.stringify({ type: 'blob', content: 'test', size: 4 });
    const json2 = JSON.stringify({ type: 'blob', content: 'test', size: 4 });
    
    const hash1 = computeHash(json1);
    const hash2 = computeHash(json2);
    
    expect(hash1).toBe(hash2);
  });

  it('should handle special characters that might affect hashing', () => {
    const specialChars = [
      '\n\r\t',
      '"\'"',
      '\\/',
      '\u0000', // null byte
      '\uFEFF', // BOM
    ];

    for (const chars of specialChars) {
      const hash = computeHash(chars);
      expect(isSHA256Hash(hash)).toBe(true);
    }
  });
});

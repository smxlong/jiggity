import { describe, it, expect } from '@jest/globals';
import { createBlob, serializeBlob, deserializeBlob, Blob } from '../../../src/core/blob.js';
import { isSHA256Hash } from '../../../src/core/hash.js';

describe('Blob Creation', () => {
  describe('createBlob', () => {
    it('should create a blob with correct structure', () => {
      const blob = createBlob('hello world');
      
      expect(blob.type).toBe('blob');
      expect(blob.content).toBe('hello world');
      expect(blob.size).toBe(11); // 'hello world' is 11 bytes
      expect(isSHA256Hash(blob.hash)).toBe(true);
    });

    it('should produce frozen (immutable) object', () => {
      const blob = createBlob('test');
      
      expect(Object.isFrozen(blob)).toBe(true);
      
      // Attempting to modify should fail
      expect(() => {
        (blob as any).content = 'modified';
      }).toThrow();
    });

    it('should compute consistent hash for same content', () => {
      const blob1 = createBlob('hello');
      const blob2 = createBlob('hello');
      
      expect(blob1.hash).toBe(blob2.hash);
    });

    it('should compute different hash for different content', () => {
      const blob1 = createBlob('hello');
      const blob2 = createBlob('world');
      
      expect(blob1.hash).not.toBe(blob2.hash);
    });

    it('should compute correct size for empty string', () => {
      const blob = createBlob('');
      
      expect(blob.size).toBe(0);
      expect(blob.content).toBe('');
    });

    it('should compute correct size for simple ASCII', () => {
      const blob = createBlob('abc');
      
      expect(blob.size).toBe(3);
    });

    it('should compute correct UTF-8 byte size', () => {
      // '😀' is 4 bytes in UTF-8
      const blob = createBlob('😀');
      
      expect(blob.size).toBe(4);
      expect(blob.content).toBe('😀');
    });

    it('should compute correct size for mixed UTF-8 content', () => {
      // 'Hello 世界' = 5 (Hello) + 1 (space) + 6 (世界, 3 bytes each) = 12 bytes
      const blob = createBlob('Hello 世界');
      
      expect(blob.size).toBe(12);
    });

    it('should handle multiline content', () => {
      const content = 'line1\nline2\nline3';
      const blob = createBlob(content);
      
      expect(blob.content).toBe(content);
      expect(blob.size).toBe(17); // Includes newlines
    });

    it('should handle very long content', () => {
      const longContent = 'a'.repeat(100000);
      const blob = createBlob(longContent);
      
      expect(blob.size).toBe(100000);
      expect(isSHA256Hash(blob.hash)).toBe(true);
    });

    it('should throw error for non-string content', () => {
      expect(() => createBlob(123 as any)).toThrow(/must be a string/);
      expect(() => createBlob(null as any)).toThrow(/must be a string/);
      expect(() => createBlob(undefined as any)).toThrow(/must be a string/);
      expect(() => createBlob({} as any)).toThrow(/must be a string/);
      expect(() => createBlob([] as any)).toThrow(/must be a string/);
    });

    it('should handle special characters', () => {
      const specialChars = 'tab:\t newline:\n quote:" backslash:\\';
      const blob = createBlob(specialChars);
      
      expect(blob.content).toBe(specialChars);
      expect(isSHA256Hash(blob.hash)).toBe(true);
    });

    it('should handle JSON-like content', () => {
      const jsonContent = '{"key": "value", "number": 42}';
      const blob = createBlob(jsonContent);
      
      expect(blob.content).toBe(jsonContent);
      expect(isSHA256Hash(blob.hash)).toBe(true);
    });
  });
});

describe('Blob Serialization', () => {
  describe('serializeBlob', () => {
    it('should serialize blob to JSON string', () => {
      const blob = createBlob('test content');
      const serialized = serializeBlob(blob);
      
      expect(typeof serialized).toBe('string');
      
      const parsed = JSON.parse(serialized);
      expect(parsed.type).toBe('blob');
      expect(parsed.content).toBe('test content');
      expect(parsed.size).toBe(12);
    });

    it('should not include hash in serialization', () => {
      const blob = createBlob('test');
      const serialized = serializeBlob(blob);
      const parsed = JSON.parse(serialized);
      
      // Hash is computed FROM serialization, so it shouldn't be in the serialized form
      expect(parsed.hash).toBeUndefined();
    });

    it('should produce same serialization for identical blobs', () => {
      const blob1 = createBlob('same');
      const blob2 = createBlob('same');
      
      const serialized1 = serializeBlob(blob1);
      const serialized2 = serializeBlob(blob2);
      
      expect(serialized1).toBe(serialized2);
    });

    it('should handle empty content', () => {
      const blob = createBlob('');
      const serialized = serializeBlob(blob);
      const parsed = JSON.parse(serialized);
      
      expect(parsed.content).toBe('');
      expect(parsed.size).toBe(0);
    });

    it('should preserve UTF-8 content in serialization', () => {
      const blob = createBlob('Hello 世界 😀');
      const serialized = serializeBlob(blob);
      const parsed = JSON.parse(serialized);
      
      expect(parsed.content).toBe('Hello 世界 😀');
    });
  });

  describe('deserializeBlob', () => {
    it('should deserialize blob from JSON string', () => {
      const original = createBlob('test content');
      const serialized = serializeBlob(original);
      const deserialized = deserializeBlob(serialized);
      
      expect(deserialized.content).toBe(original.content);
      expect(deserialized.size).toBe(original.size);
      expect(deserialized.hash).toBe(original.hash);
    });

    it('should produce frozen object', () => {
      const original = createBlob('test');
      const serialized = serializeBlob(original);
      const deserialized = deserializeBlob(serialized);
      
      expect(Object.isFrozen(deserialized)).toBe(true);
    });

    it('should round-trip correctly', () => {
      const testCases = [
        '',
        'simple',
        'Hello 世界',
        '😀😀😀',
        'line1\nline2\nline3',
        '{"json": true}',
        'special:\t\n\r',
      ];

      for (const content of testCases) {
        const original = createBlob(content);
        const serialized = serializeBlob(original);
        const deserialized = deserializeBlob(serialized);
        
        expect(deserialized.content).toBe(original.content);
        expect(deserialized.size).toBe(original.size);
        expect(deserialized.hash).toBe(original.hash);
      }
    });

    it('should throw error for invalid JSON', () => {
      expect(() => deserializeBlob('not json')).toThrow();
      expect(() => deserializeBlob('{incomplete')).toThrow();
    });

    it('should throw error for wrong type', () => {
      const wrongType = JSON.stringify({
        type: 'tree',
        content: 'test',
        size: 4,
      });
      
      expect(() => deserializeBlob(wrongType)).toThrow(/Expected type 'blob'/);
    });

    it('should throw error for missing content', () => {
      const missingContent = JSON.stringify({
        type: 'blob',
        size: 4,
      });
      
      expect(() => deserializeBlob(missingContent)).toThrow(/content must be a string/);
    });

    it('should throw error for non-string content', () => {
      const nonStringContent = JSON.stringify({
        type: 'blob',
        content: 123,
        size: 4,
      });
      
      expect(() => deserializeBlob(nonStringContent)).toThrow(/content must be a string/);
    });

    it('should throw error for missing size', () => {
      const missingSize = JSON.stringify({
        type: 'blob',
        content: 'test',
      });
      
      expect(() => deserializeBlob(missingSize)).toThrow(/size must be a number/);
    });

    it('should throw error for non-number size', () => {
      const nonNumberSize = JSON.stringify({
        type: 'blob',
        content: 'test',
        size: 'four',
      });
      
      expect(() => deserializeBlob(nonNumberSize)).toThrow(/size must be a number/);
    });

    it('should recompute hash on deserialization', () => {
      // Even if serialized data includes a hash, deserializeBlob should recompute it
      const original = createBlob('test');
      const serialized = JSON.stringify({
        type: 'blob',
        content: 'test',
        size: 4,
        hash: 'fake-hash',
      });
      
      const deserialized = deserializeBlob(serialized);
      
      // Should recompute correct hash, not use fake one
      expect(deserialized.hash).toBe(original.hash);
      expect(deserialized.hash).not.toBe('fake-hash');
    });
  });
});

describe('Blob Content Addressing', () => {
  it('should produce same hash for same content', () => {
    const blobs = Array.from({ length: 10 }, () => createBlob('same content'));
    const hashes = blobs.map(b => b.hash);
    
    // All hashes should be identical
    expect(new Set(hashes).size).toBe(1);
  });

  it('should produce different hashes for different content', () => {
    const contents = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    const blobs = contents.map(createBlob);
    const hashes = blobs.map(b => b.hash);
    
    // All hashes should be unique
    expect(new Set(hashes).size).toBe(10);
  });

  it('should detect even tiny differences', () => {
    const blob1 = createBlob('content');
    const blob2 = createBlob('Content'); // Capital C
    const blob3 = createBlob('content '); // Trailing space
    
    expect(blob1.hash).not.toBe(blob2.hash);
    expect(blob1.hash).not.toBe(blob3.hash);
    expect(blob2.hash).not.toBe(blob3.hash);
  });

  it('should handle content-addressed storage pattern', () => {
    // Simulate content-addressed storage
    const storage = new Map<string, Blob>();
    
    const blob1 = createBlob('file1 content');
    const blob2 = createBlob('file2 content');
    const blob3 = createBlob('file1 content'); // Duplicate of blob1
    
    storage.set(blob1.hash, blob1);
    storage.set(blob2.hash, blob2);
    storage.set(blob3.hash, blob3);
    
    // Should only have 2 entries (blob1 and blob3 share same hash)
    expect(storage.size).toBe(2);
    
    // Retrieving by hash should return identical content
    const retrieved = storage.get(blob1.hash);
    expect(retrieved?.content).toBe('file1 content');
  });
});

describe('Blob Type Safety', () => {
  it('should have correct TypeScript type', () => {
    const blob = createBlob('test');
    
    // Type assertions to verify structure
    const _typeCheck: Blob = blob;
    expect(_typeCheck.type).toBe('blob');
    expect(typeof _typeCheck.content).toBe('string');
    expect(typeof _typeCheck.size).toBe('number');
    expect(typeof _typeCheck.hash).toBe('string');
  });

  it('should not allow mutation after creation', () => {
    const blob = createBlob('immutable');
    
    // These should all fail or be no-ops in strict mode
    expect(() => {
      (blob as any).content = 'mutated';
    }).toThrow();
    
    expect(() => {
      (blob as any).size = 999;
    }).toThrow();
    
    expect(() => {
      (blob as any).hash = 'fake';
    }).toThrow();
  });
});

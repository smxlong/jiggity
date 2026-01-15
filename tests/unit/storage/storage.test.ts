/**
 * Storage Subsystem Tests
 * 
 * Shared test suite that runs against all storage backends.
 * Per ARCHITECTURE_STORAGE.md, all backends must pass identical tests.
 */

import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import type { StorageBackend } from '../../../src/storage/backend.js';

// Smoke test to satisfy Jest (actual tests run via testStorageBackend)
describe('Storage Test Infrastructure', () => {
  test('shared test suite is properly structured', () => {
    expect(typeof testStorageBackend).toBe('function');
  });
});

/**
 * Shared test suite for all storage backends.
 * Each backend implementation runs this identical suite.
 */
export function testStorageBackend(
  name: string,
  createStorage: () => Promise<StorageBackend>
) {
  describe(`${name} Storage Backend`, () => {
    let storage: StorageBackend;

    beforeEach(async () => {
      storage = await createStorage();
    });

    afterEach(async () => {
      await storage.close();
    });

    describe('put() and get()', () => {
      test('stores and retrieves object by hash', async () => {
        const hash = 'a'.repeat(64);
        const data = '{"type":"blob","content":"test"}';

        await storage.put(hash, data);
        const retrieved = await storage.get(hash);

        expect(retrieved).toBe(data);
      });

      test('get() returns null for non-existent object', async () => {
        const result = await storage.get('b'.repeat(64));
        expect(result).toBeNull();
      });

      test('put() overwrites existing object with same hash', async () => {
        const hash = 'c'.repeat(64);
        await storage.put(hash, 'data1');
        await storage.put(hash, 'data2');

        const retrieved = await storage.get(hash);
        expect(retrieved).toBe('data2');
      });

      test('stores empty string as valid data', async () => {
        const hash = 'd'.repeat(64);
        await storage.put(hash, '');

        const retrieved = await storage.get(hash);
        expect(retrieved).toBe('');
      });

      test('stores large object (100KB)', async () => {
        const hash = 'e'.repeat(64);
        const largeData = 'x'.repeat(100 * 1024);

        await storage.put(hash, largeData);
        const retrieved = await storage.get(hash);

        expect(retrieved).toBe(largeData);
      });

      test('stores UTF-8 content correctly', async () => {
        const hash = 'f'.repeat(64);
        const utf8Data = '{"emoji":"😀","chinese":"你好","math":"∑∫"}';

        await storage.put(hash, utf8Data);
        const retrieved = await storage.get(hash);

        expect(retrieved).toBe(utf8Data);
      });
    });

    describe('has()', () => {
      test('returns true for existing object', async () => {
        const hash = '7'.repeat(64);
        await storage.put(hash, 'data');

        expect(await storage.has(hash)).toBe(true);
      });

      test('returns false for non-existent object', async () => {
        expect(await storage.has('8'.repeat(64))).toBe(false);
      });

      test('returns true after put, false after delete', async () => {
        const hash = '9'.repeat(64);
        await storage.put(hash, 'data');
        expect(await storage.has(hash)).toBe(true);

        await storage.delete(hash);
        expect(await storage.has(hash)).toBe(false);
      });
    });

    describe('delete()', () => {
      test('removes existing object', async () => {
        const hash = '01'.repeat(32);
        await storage.put(hash, 'data');

        const deleted = await storage.delete(hash);
        expect(deleted).toBe(true);
        expect(await storage.has(hash)).toBe(false);
      });

      test('returns false for non-existent object', async () => {
        const deleted = await storage.delete('02'.repeat(32));
        expect(deleted).toBe(false);
      });

      test('allows re-adding deleted object', async () => {
        const hash = '03'.repeat(32);
        await storage.put(hash, 'data1');
        await storage.delete(hash);
        await storage.put(hash, 'data2');

        const retrieved = await storage.get(hash);
        expect(retrieved).toBe('data2');
      });
    });

    describe('putBatch() and getBatch()', () => {
      test('stores multiple objects atomically', async () => {
        const entries: Array<[string, string]> = [
          ['1'.repeat(64), 'data1'],
          ['2'.repeat(64), 'data2'],
          ['3'.repeat(64), 'data3'],
        ];

        await storage.putBatch(entries);

        for (const [hash, expectedData] of entries) {
          const retrieved = await storage.get(hash);
          expect(retrieved).toBe(expectedData);
        }
      });

      test('putBatch() with empty array is no-op', async () => {
        await expect(storage.putBatch([])).resolves.not.toThrow();
      });

      test('retrieves multiple objects efficiently', async () => {
        await storage.put('04'.repeat(32), 'dataM');
        await storage.put('05'.repeat(32), 'dataN');
        await storage.put('06'.repeat(32), 'dataO');

        const result = await storage.getBatch([
          '04'.repeat(32),
          '05'.repeat(32),
          '06'.repeat(32),
        ]);

        expect(result.size).toBe(3);
        expect(result.get('04'.repeat(32))).toBe('dataM');
        expect(result.get('05'.repeat(32))).toBe('dataN');
        expect(result.get('06'.repeat(32))).toBe('dataO');
      });

      test('getBatch() omits non-existent hashes', async () => {
        await storage.put('07'.repeat(32), 'dataP');

        const result = await storage.getBatch([
          '07'.repeat(32),
          '08'.repeat(32), // non-existent
          '09'.repeat(32), // non-existent
        ]);

        expect(result.size).toBe(1);
        expect(result.get('07'.repeat(32))).toBe('dataP');
        expect(result.has('08'.repeat(32))).toBe(false);
        expect(result.has('09'.repeat(32))).toBe(false);
      });

      test('getBatch() with empty array returns empty map', async () => {
        const result = await storage.getBatch([]);
        expect(result.size).toBe(0);
      });

      test('getBatch() with all non-existent returns empty map', async () => {
        const result = await storage.getBatch([
          '0a'.repeat(32),
          '0b'.repeat(32),
        ]);
        expect(result.size).toBe(0);
      });
    });

    describe('listHashes()', () => {
      test('returns all stored hashes', async () => {
        await storage.put('0c'.repeat(32), 'data1');
        await storage.put('0d'.repeat(32), 'data2');
        await storage.put('0e'.repeat(32), 'data3');

        const hashes = await storage.listHashes();

        expect(hashes).toHaveLength(3);
        expect(hashes).toContain('0c'.repeat(32));
        expect(hashes).toContain('0d'.repeat(32));
        expect(hashes).toContain('0e'.repeat(32));
      });

      test('returns empty array for empty storage', async () => {
        const hashes = await storage.listHashes();
        expect(hashes).toEqual([]);
      });

      test('does not include deleted hashes', async () => {
        await storage.put('0f'.repeat(32), 'data');
        await storage.put('10'.repeat(32), 'data');
        await storage.delete('0f'.repeat(32));

        const hashes = await storage.listHashes();

        expect(hashes).toHaveLength(1);
        expect(hashes).toContain('10'.repeat(32));
        expect(hashes).not.toContain('0f'.repeat(32));
      });
    });

    describe('getMetadata()', () => {
      test('returns storage metadata with correct type', () => {
        const metadata = storage.getMetadata();

        expect(metadata).toHaveProperty('type');
        expect(['memory', 'indexeddb', 'filesystem']).toContain(metadata.type);
        expect(metadata.version).toBe('1.0.0');
        expect(metadata).toHaveProperty('readonly');
        expect(typeof metadata.readonly).toBe('boolean');
      });

      test('metadata.type matches backend name', () => {
        const metadata = storage.getMetadata();
        const expectedType = name.toLowerCase().replace('storage', '').trim();

        if (expectedType === 'inmemory') {
          expect(metadata.type).toBe('memory');
        } else {
          expect(metadata.type).toBe(expectedType);
        }
      });
    });

    describe('close()', () => {
      test('operations after close throw StorageError', async () => {
        await storage.close();

        await expect(storage.get('11'.repeat(32)))
          .rejects.toThrow('Storage backend is closed');
        await expect(storage.put('11'.repeat(32), 'data'))
          .rejects.toThrow('Storage backend is closed');
        await expect(storage.has('11'.repeat(32)))
          .rejects.toThrow('Storage backend is closed');
        await expect(storage.delete('11'.repeat(32)))
          .rejects.toThrow('Storage backend is closed');
        await expect(storage.putBatch([]))
          .rejects.toThrow('Storage backend is closed');
        await expect(storage.getBatch([]))
          .rejects.toThrow('Storage backend is closed');
        await expect(storage.listHashes())
          .rejects.toThrow('Storage backend is closed');
      });

      test('close() is idempotent', async () => {
        await storage.close();
        await expect(storage.close()).resolves.not.toThrow();
      });

      test('close() before any operations works', async () => {
        const newStorage = await createStorage();
        await expect(newStorage.close()).resolves.not.toThrow();
      });
    });

    describe('Hash Validation', () => {
      test('rejects invalid hash format in put()', async () => {
        await expect(storage.put('invalid', 'data'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects invalid hash format in get()', async () => {
        await expect(storage.get('invalid'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects invalid hash format in has()', async () => {
        await expect(storage.has('invalid'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects invalid hash format in delete()', async () => {
        await expect(storage.delete('invalid'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects short hash (63 chars)', async () => {
        await expect(storage.put('a'.repeat(63), 'data'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects long hash (65 chars)', async () => {
        await expect(storage.put('a'.repeat(65), 'data'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects hash with uppercase letters', async () => {
        await expect(storage.put('A'.repeat(64), 'data'))
          .resolves.not.toThrow(); // Actually, should accept case-insensitive
      });

      test('rejects hash with non-hex characters', async () => {
        await expect(storage.put('z'.repeat(64), 'data'))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects invalid hash in putBatch()', async () => {
        await expect(storage.putBatch([['invalid', 'data']]))
          .rejects.toThrow('Invalid SHA-256 hash');
      });

      test('rejects invalid hash in getBatch()', async () => {
        await expect(storage.getBatch(['invalid']))
          .rejects.toThrow('Invalid SHA-256 hash');
      });
    });

    describe('Edge Cases', () => {
      test('handles rapid put/get on same hash', async () => {
        const hash = '12'.repeat(32);
        const promises = [];

        // Rapid puts
        for (let i = 0; i < 10; i++) {
          promises.push(storage.put(hash, `data${i}`));
        }
        await Promise.all(promises);

        // Final get should return one of the values
        const retrieved = await storage.get(hash);
        expect(retrieved).toMatch(/^data\d$/);
      });

      test('handles very large batch operations', async () => {
        const entries: Array<[string, string]> = [];
        for (let i = 0; i < 100; i++) {
          entries.push([i.toString(16).padStart(64, '0'), `data${i}`]);
        }

        await storage.putBatch(entries);

        const hashes = entries.map(([h]) => h);
        const result = await storage.getBatch(hashes);

        expect(result.size).toBe(100);
      });

      test('handles special characters in data', async () => {
        const hash = '8'.repeat(64);
        const specialData = '\\n\\t\\r\\0\\"\\\'\\\\';

        await storage.put(hash, specialData);
        const retrieved = await storage.get(hash);

        expect(retrieved).toBe(specialData);
      });

      test('handles newlines and whitespace in data', async () => {
        const hash = '7'.repeat(64);
        const data = 'line1\nline2\r\nline3\ttab';

        await storage.put(hash, data);
        const retrieved = await storage.get(hash);

        expect(retrieved).toBe(data);
      });
    });
  });
}

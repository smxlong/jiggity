import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  CommitIdentity,
  CreateCommitOptions,
  createCommit,
  serializeCommit,
  deserializeCommit,
} from '../../../src/core/commit.js';
import { isSHA256Hash, toSHA256Hash } from '../../../src/core/hash.js';

// Helper to create dummy hash for testing
const dummyHash = (char: string) => char.repeat(64) as ReturnType<typeof toSHA256Hash>;

describe('CommitIdentity', () => {
  let validIdentity: CommitIdentity;

  beforeEach(() => {
    validIdentity = {
      name: 'Test User',
      email: 'test@example.com',
      timestamp: Date.now(),
    };
  });

  it('should have correct structure', () => {
    expect(validIdentity.name).toBe('Test User');
    expect(validIdentity.email).toBe('test@example.com');
    expect(typeof validIdentity.timestamp).toBe('number');
  });
});

describe('Commit Creation', () => {
  let testIdentity: CommitIdentity;
  let baseOptions: CreateCommitOptions;

  beforeEach(() => {
    testIdentity = {
      name: 'Test User',
      email: 'test@example.com',
      timestamp: Date.now(),
    };

    baseOptions = {
      tree: dummyHash('a'),
      parents: [],
      author: testIdentity,
      message: 'Initial commit',
    };
  });

  describe('createCommit', () => {
    it('should create commit with correct structure', () => {
      const commit = createCommit(baseOptions);

      expect(commit.type).toBe('commit');
      expect(commit.tree).toBe(dummyHash('a'));
      expect(commit.parents).toEqual([]);
      expect(commit.author).toEqual(testIdentity);
      expect(commit.committer).toEqual(testIdentity);
      expect(commit.message).toBe('Initial commit');
      expect(isSHA256Hash(commit.hash)).toBe(true);
    });

    it('should produce frozen (immutable) object', () => {
      const commit = createCommit(baseOptions);

      expect(Object.isFrozen(commit)).toBe(true);
      expect(Object.isFrozen(commit.parents)).toBe(true);
      expect(Object.isFrozen(commit.author)).toBe(true);
      expect(Object.isFrozen(commit.committer)).toBe(true);
    });

    it('should use author as committer when committer not provided', () => {
      const commit = createCommit(baseOptions);

      expect(commit.committer).toEqual(testIdentity);
      expect(commit.committer).toBe(commit.author);
    });

    it('should use separate committer when provided', () => {
      const committer: CommitIdentity = {
        name: 'Committer Name',
        email: 'committer@example.com',
        timestamp: Date.now(),
      };

      const commit = createCommit({
        ...baseOptions,
        committer,
      });

      expect(commit.author).toEqual(testIdentity);
      expect(commit.committer).toEqual(committer);
      expect(commit.committer).not.toBe(commit.author);
    });

    it('should create commit with single parent', () => {
      const commit = createCommit({
        ...baseOptions,
        parents: [dummyHash('b')],
        message: 'Second commit',
      });

      expect(commit.parents).toHaveLength(1);
      expect(commit.parents[0]).toBe(dummyHash('b'));
    });

    it('should create commit with multiple parents (merge)', () => {
      const commit = createCommit({
        ...baseOptions,
        parents: [dummyHash('b'), dummyHash('c')],
        message: 'Merge commit',
      });

      expect(commit.parents).toHaveLength(2);
    });

    it('should sort parents for canonical ordering', () => {
      const commit = createCommit({
        ...baseOptions,
        parents: [dummyHash('c'), dummyHash('a'), dummyHash('b')],
        message: 'Multi-parent commit',
      });

      expect(commit.parents[0]).toBe(dummyHash('a'));
      expect(commit.parents[1]).toBe(dummyHash('b'));
      expect(commit.parents[2]).toBe(dummyHash('c'));
    });

    it('should produce same hash when parents in different order', () => {
      const commit1 = createCommit({
        ...baseOptions,
        parents: [dummyHash('a'), dummyHash('b')],
        message: 'Test',
      });

      const commit2 = createCommit({
        ...baseOptions,
        parents: [dummyHash('b'), dummyHash('a')],
        message: 'Test',
      });

      expect(commit1.hash).toBe(commit2.hash);
    });

    it('should store metadata when provided', () => {
      const metadata = {
        promptId: '12345',
        tags: ['feature', 'important'],
        customData: { key: 'value' },
      };

      const commit = createCommit({
        ...baseOptions,
        metadata,
      });

      expect(commit.metadata).toEqual(metadata);
      expect(Object.isFrozen(commit.metadata)).toBe(true);
    });

    it('should not have metadata field when not provided', () => {
      const commit = createCommit(baseOptions);

      expect(commit.metadata).toBeUndefined();
    });

    it('should produce consistent hash for same data', () => {
      const commit1 = createCommit(baseOptions);
      const commit2 = createCommit(baseOptions);

      expect(commit1.hash).toBe(commit2.hash);
    });

    it('should produce different hashes for different messages', () => {
      const commit1 = createCommit({ ...baseOptions, message: 'Message 1' });
      const commit2 = createCommit({ ...baseOptions, message: 'Message 2' });

      expect(commit1.hash).not.toBe(commit2.hash);
    });

    it('should produce different hashes for different trees', () => {
      const commit1 = createCommit({ ...baseOptions, tree: dummyHash('a') });
      const commit2 = createCommit({ ...baseOptions, tree: dummyHash('b') });

      expect(commit1.hash).not.toBe(commit2.hash);
    });

    it('should produce different hashes for different parents', () => {
      const commit1 = createCommit({ ...baseOptions, parents: [] });
      const commit2 = createCommit({ ...baseOptions, parents: [dummyHash('b')] });

      expect(commit1.hash).not.toBe(commit2.hash);
    });

    it('should produce different hashes for different metadata', () => {
      const commit1 = createCommit({ ...baseOptions, metadata: { key: 'value1' } });
      const commit2 = createCommit({ ...baseOptions, metadata: { key: 'value2' } });

      expect(commit1.hash).not.toBe(commit2.hash);
    });
  });
});

describe('Commit Validation', () => {
  let testIdentity: CommitIdentity;
  let baseOptions: CreateCommitOptions;

  beforeEach(() => {
    testIdentity = {
      name: 'Test User',
      email: 'test@example.com',
      timestamp: Date.now(),
    };

    baseOptions = {
      tree: dummyHash('a'),
      parents: [],
      author: testIdentity,
      message: 'Test commit',
    };
  });

  describe('Tree validation', () => {
    it('should throw for invalid tree hash', () => {
      expect(() => createCommit({
        ...baseOptions,
        tree: 'invalid-hash' as any,
      })).toThrow(/Invalid SHA-256 hash/);
    });
  });

  describe('Parents validation', () => {
    it('should throw for non-array parents', () => {
      expect(() => createCommit({
        ...baseOptions,
        parents: 'not-array' as any,
      })).toThrow(/parents must be an array/);
    });

    it('should throw for invalid parent hash', () => {
      expect(() => createCommit({
        ...baseOptions,
        parents: ['invalid-hash'] as any,
      })).toThrow(/Invalid SHA-256 hash/);
    });

    it('should throw for mixed valid/invalid parent hashes', () => {
      expect(() => createCommit({
        ...baseOptions,
        parents: [dummyHash('a'), 'invalid'] as any,
      })).toThrow(/Invalid SHA-256 hash/);
    });
  });

  describe('Author validation', () => {
    it('should throw for missing author name', () => {
      expect(() => createCommit({
        ...baseOptions,
        author: { ...testIdentity, name: '' },
      })).toThrow(/name must be a non-empty string/);
    });

    it('should throw for non-string author name', () => {
      expect(() => createCommit({
        ...baseOptions,
        author: { ...testIdentity, name: 123 as any },
      })).toThrow(/name must be a non-empty string/);
    });

    it('should throw for missing author email', () => {
      expect(() => createCommit({
        ...baseOptions,
        author: { ...testIdentity, email: '' },
      })).toThrow(/email must be a non-empty string/);
    });

    it('should throw for non-string author email', () => {
      expect(() => createCommit({
        ...baseOptions,
        author: { ...testIdentity, email: null as any },
      })).toThrow(/email must be a non-empty string/);
    });

    it('should throw for invalid author email format', () => {
      const invalidEmails = [
        'notanemail',
        'missing@domain',
        '@nodomain.com',
        'spaces in@email.com',
        'double@@email.com',
      ];

      for (const email of invalidEmails) {
        expect(() => createCommit({
          ...baseOptions,
          author: { ...testIdentity, email },
        })).toThrow(/Invalid email format/);
      }
    });

    it('should accept valid email formats', () => {
      const validEmails = [
        'user@example.com',
        'first.last@example.com',
        'user+tag@example.co.uk',
        'user_name@subdomain.example.com',
      ];

      for (const email of validEmails) {
        expect(() => createCommit({
          ...baseOptions,
          author: { ...testIdentity, email },
        })).not.toThrow();
      }
    });

    it('should throw for negative timestamp', () => {
      expect(() => createCommit({
        ...baseOptions,
        author: { ...testIdentity, timestamp: -1 },
      })).toThrow(/timestamp must be a positive number/);
    });

    it('should throw for non-number timestamp', () => {
      expect(() => createCommit({
        ...baseOptions,
        author: { ...testIdentity, timestamp: 'not-number' as any },
      })).toThrow(/timestamp must be a positive number/);
    });
  });

  describe('Committer validation', () => {
    it('should validate committer when provided', () => {
      expect(() => createCommit({
        ...baseOptions,
        committer: { ...testIdentity, email: 'invalid' },
      })).toThrow(/Invalid email format/);
    });

    it('should validate committer name', () => {
      expect(() => createCommit({
        ...baseOptions,
        committer: { ...testIdentity, name: '' },
      })).toThrow(/name must be a non-empty string/);
    });

    it('should validate committer timestamp', () => {
      expect(() => createCommit({
        ...baseOptions,
        committer: { ...testIdentity, timestamp: -10 },
      })).toThrow(/timestamp must be a positive number/);
    });
  });

  describe('Message validation', () => {
    it('should throw for empty message', () => {
      expect(() => createCommit({
        ...baseOptions,
        message: '',
      })).toThrow(/message must be a non-empty string/);
    });

    it('should throw for whitespace-only message', () => {
      expect(() => createCommit({
        ...baseOptions,
        message: '   ',
      })).toThrow(/message must be a non-empty string/);
    });

    it('should throw for non-string message', () => {
      expect(() => createCommit({
        ...baseOptions,
        message: 123 as any,
      })).toThrow(/message must be a non-empty string/);
    });

    it('should accept multiline messages', () => {
      const message = 'Subject line\n\nBody paragraph 1\n\nBody paragraph 2';
      
      expect(() => createCommit({
        ...baseOptions,
        message,
      })).not.toThrow();
    });

    it('should accept long messages', () => {
      const message = 'A'.repeat(10000);
      
      expect(() => createCommit({
        ...baseOptions,
        message,
      })).not.toThrow();
    });
  });
});

describe('Commit Serialization', () => {
  let testIdentity: CommitIdentity;
  let baseOptions: CreateCommitOptions;

  beforeEach(() => {
    testIdentity = {
      name: 'Test User',
      email: 'test@example.com',
      timestamp: 1234567890000,
    };

    baseOptions = {
      tree: dummyHash('a'),
      parents: [],
      author: testIdentity,
      message: 'Test commit',
    };
  });

  describe('serializeCommit', () => {
    it('should serialize commit to JSON', () => {
      const commit = createCommit(baseOptions);
      const serialized = serializeCommit(commit);

      const parsed = JSON.parse(serialized);
      expect(parsed.type).toBe('commit');
      expect(parsed.tree).toBe(dummyHash('a'));
      expect(parsed.message).toBe('Test commit');
    });

    it('should not include hash in serialization', () => {
      const commit = createCommit(baseOptions);
      const serialized = serializeCommit(commit);
      const parsed = JSON.parse(serialized);

      expect(parsed.hash).toBeUndefined();
    });

    it('should include metadata when present', () => {
      const commit = createCommit({
        ...baseOptions,
        metadata: { key: 'value' },
      });

      const serialized = serializeCommit(commit);
      const parsed = JSON.parse(serialized);

      expect(parsed.metadata).toEqual({ key: 'value' });
    });

    it('should not include metadata field when absent', () => {
      const commit = createCommit(baseOptions);
      const serialized = serializeCommit(commit);
      const parsed = JSON.parse(serialized);

      expect(parsed.metadata).toBeUndefined();
    });
  });

  describe('deserializeCommit', () => {
    it('should deserialize commit from JSON', () => {
      const original = createCommit(baseOptions);
      const serialized = serializeCommit(original);
      const deserialized = deserializeCommit(serialized);

      expect(deserialized.tree).toBe(original.tree);
      expect(deserialized.message).toBe(original.message);
      expect(deserialized.hash).toBe(original.hash);
    });

    it('should produce frozen object', () => {
      const original = createCommit(baseOptions);
      const serialized = serializeCommit(original);
      const deserialized = deserializeCommit(serialized);

      expect(Object.isFrozen(deserialized)).toBe(true);
      expect(Object.isFrozen(deserialized.parents)).toBe(true);
      expect(Object.isFrozen(deserialized.author)).toBe(true);
      expect(Object.isFrozen(deserialized.committer)).toBe(true);
    });

    it('should round-trip correctly', () => {
      const testCases: CreateCommitOptions[] = [
        baseOptions,
        { ...baseOptions, parents: [dummyHash('b')] },
        { ...baseOptions, parents: [dummyHash('b'), dummyHash('c')] },
        { ...baseOptions, metadata: { key: 'value' } },
        {
          ...baseOptions,
          committer: {
            name: 'Committer',
            email: 'committer@example.com',
            timestamp: Date.now(),
          },
        },
      ];

      for (const options of testCases) {
        const original = createCommit(options);
        const serialized = serializeCommit(original);
        const deserialized = deserializeCommit(serialized);

        expect(deserialized.tree).toBe(original.tree);
        expect(deserialized.parents).toEqual(original.parents);
        expect(deserialized.author).toEqual(original.author);
        expect(deserialized.committer).toEqual(original.committer);
        expect(deserialized.message).toBe(original.message);
        expect(deserialized.metadata).toEqual(original.metadata);
        expect(deserialized.hash).toBe(original.hash);
      }
    });

    it('should throw for invalid JSON', () => {
      expect(() => deserializeCommit('not json')).toThrow();
    });

    it('should throw for wrong type', () => {
      const wrongType = JSON.stringify({
        type: 'blob',
        tree: dummyHash('a'),
        parents: [],
        author: testIdentity,
        committer: testIdentity,
        message: 'Test',
      });

      expect(() => deserializeCommit(wrongType)).toThrow(/Expected type 'commit'/);
    });

    it('should validate deserialized data', () => {
      const invalidData = JSON.stringify({
        type: 'commit',
        tree: 'invalid-hash',
        parents: [],
        author: testIdentity,
        committer: testIdentity,
        message: 'Test',
      });

      expect(() => deserializeCommit(invalidData)).toThrow();
    });
  });
});

describe('Commit Type Safety', () => {
  it('should not allow mutation after creation', () => {
    const commit = createCommit({
      tree: dummyHash('a'),
      parents: [dummyHash('b')],
      author: {
        name: 'Author',
        email: 'author@example.com',
        timestamp: Date.now(),
      },
      message: 'Test',
    });

    expect(() => {
      (commit as any).message = 'Changed';
    }).toThrow();

    expect(() => {
      (commit.parents as any).push(dummyHash('c'));
    }).toThrow();

    expect(() => {
      (commit.author as any).name = 'Changed';
    }).toThrow();
  });
});

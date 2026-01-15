import { describe, it, expect } from '@jest/globals';
import {
  TreeEntryMode,
  TreeEntry,
  createTree,
  serializeTree,
  deserializeTree,
  findEntry,
} from '../../../src/core/tree.js';
import { isSHA256Hash, toSHA256Hash } from '../../../src/core/hash.js';

// Helper to create a dummy hash for testing
const dummyHash = (char: string) => char.repeat(64) as ReturnType<typeof toSHA256Hash>;

describe('TreeEntryMode Enum', () => {
  it('should have correct File mode', () => {
    expect(TreeEntryMode.File).toBe('100644');
  });

  it('should have correct Executable mode', () => {
    expect(TreeEntryMode.Executable).toBe('100755');
  });

  it('should have correct Directory mode', () => {
    expect(TreeEntryMode.Directory).toBe('040000');
  });
});

describe('Tree Creation', () => {
  describe('createTree', () => {
    it('should create empty tree', () => {
      const tree = createTree([]);
      
      expect(tree.type).toBe('tree');
      expect(tree.entries).toEqual([]);
      expect(isSHA256Hash(tree.hash)).toBe(true);
    });

    it('should create tree with single entry', () => {
      const entries: TreeEntry[] = [
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ];
      
      const tree = createTree(entries);
      
      expect(tree.type).toBe('tree');
      expect(tree.entries.length).toBe(1);
      expect(tree.entries[0]?.name).toBe('file.txt');
    });

    it('should create tree with multiple entries', () => {
      const entries: TreeEntry[] = [
        { name: 'file1.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
        { name: 'file2.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
        { name: 'dir', mode: TreeEntryMode.Directory, hash: dummyHash('c') },
      ];
      
      const tree = createTree(entries);
      
      expect(tree.entries.length).toBe(3);
    });

    it('should produce frozen (immutable) object', () => {
      const tree = createTree([
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ]);
      
      expect(Object.isFrozen(tree)).toBe(true);
      expect(Object.isFrozen(tree.entries)).toBe(true);
    });

    it('should sort entries by name', () => {
      const entries: TreeEntry[] = [
        { name: 'z.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
        { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
        { name: 'm.txt', mode: TreeEntryMode.File, hash: dummyHash('c') },
      ];
      
      const tree = createTree(entries);
      
      expect(tree.entries[0]?.name).toBe('a.txt');
      expect(tree.entries[1]?.name).toBe('m.txt');
      expect(tree.entries[2]?.name).toBe('z.txt');
    });

    it('should produce same hash when entries in different order', () => {
      const entries1: TreeEntry[] = [
        { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
        { name: 'b.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
      ];
      
      const entries2: TreeEntry[] = [
        { name: 'b.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
        { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ];
      
      const tree1 = createTree(entries1);
      const tree2 = createTree(entries2);
      
      expect(tree1.hash).toBe(tree2.hash);
    });

    it('should produce consistent hash for same entries', () => {
      const entries: TreeEntry[] = [
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ];
      
      const tree1 = createTree(entries);
      const tree2 = createTree(entries);
      
      expect(tree1.hash).toBe(tree2.hash);
    });

    it('should produce different hash for different entries', () => {
      const tree1 = createTree([
        { name: 'file1.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ]);
      
      const tree2 = createTree([
        { name: 'file2.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
      ]);
      
      expect(tree1.hash).not.toBe(tree2.hash);
    });

    it('should throw for non-array entries', () => {
      expect(() => createTree('not array' as any)).toThrow(/must be an array/);
      expect(() => createTree({} as any)).toThrow(/must be an array/);
      expect(() => createTree(null as any)).toThrow(/must be an array/);
    });

    it('should throw for duplicate entry names', () => {
      const entries: TreeEntry[] = [
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
      ];
      
      expect(() => createTree(entries)).toThrow(/duplicate/i);
    });
  });
});

describe('TreeEntry Validation', () => {
  it('should reject entry with empty name', () => {
    const entries: TreeEntry[] = [
      { name: '', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ];
    
    expect(() => createTree(entries)).toThrow(/name must be a non-empty string/);
  });

  it('should reject entry with non-string name', () => {
    const entries = [
      { name: 123, mode: TreeEntryMode.File, hash: dummyHash('a') },
    ] as any;
    
    expect(() => createTree(entries)).toThrow(/name must be a non-empty string/);
  });

  it('should reject entry with forward slash in name', () => {
    const entries: TreeEntry[] = [
      { name: 'path/to/file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ];
    
    expect(() => createTree(entries)).toThrow(/cannot contain path separators/);
  });

  it('should reject entry with backslash in name', () => {
    const entries: TreeEntry[] = [
      { name: 'path\\to\\file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ];
    
    expect(() => createTree(entries)).toThrow(/cannot contain path separators/);
  });

  it('should reject entry named "."', () => {
    const entries: TreeEntry[] = [
      { name: '.', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ];
    
    expect(() => createTree(entries)).toThrow(/cannot be . or \.\./);
  });

  it('should reject entry named ".."', () => {
    const entries: TreeEntry[] = [
      { name: '..', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ];
    
    expect(() => createTree(entries)).toThrow(/cannot be . or \.\./);
  });

  it('should reject entry with invalid mode', () => {
    const entries = [
      { name: 'file.txt', mode: '999999', hash: dummyHash('a') },
    ] as any;
    
    expect(() => createTree(entries)).toThrow(/Invalid TreeEntry mode/);
  });

  it('should reject entry with invalid hash', () => {
    const entries = [
      { name: 'file.txt', mode: TreeEntryMode.File, hash: 'not-a-hash' },
    ] as any;
    
    expect(() => createTree(entries)).toThrow(/Invalid SHA-256 hash/);
  });
});

describe('Tree Serialization', () => {
  describe('serializeTree', () => {
    it('should serialize empty tree', () => {
      const tree = createTree([]);
      const serialized = serializeTree(tree);
      
      const parsed = JSON.parse(serialized);
      expect(parsed.type).toBe('tree');
      expect(parsed.entries).toEqual([]);
    });

    it('should serialize tree with entries', () => {
      const tree = createTree([
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ]);
      
      const serialized = serializeTree(tree);
      const parsed = JSON.parse(serialized);
      
      expect(parsed.type).toBe('tree');
      expect(parsed.entries).toHaveLength(1);
      expect(parsed.entries[0].name).toBe('file.txt');
    });

    it('should not include hash in serialization', () => {
      const tree = createTree([
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ]);
      
      const serialized = serializeTree(tree);
      const parsed = JSON.parse(serialized);
      
      expect(parsed.hash).toBeUndefined();
    });

    it('should preserve entry order (sorted)', () => {
      const tree = createTree([
        { name: 'c.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
        { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
        { name: 'b.txt', mode: TreeEntryMode.File, hash: dummyHash('c') },
      ]);
      
      const serialized = serializeTree(tree);
      const parsed = JSON.parse(serialized);
      
      expect(parsed.entries[0].name).toBe('a.txt');
      expect(parsed.entries[1].name).toBe('b.txt');
      expect(parsed.entries[2].name).toBe('c.txt');
    });
  });

  describe('deserializeTree', () => {
    it('should deserialize empty tree', () => {
      const original = createTree([]);
      const serialized = serializeTree(original);
      const deserialized = deserializeTree(serialized);
      
      expect(deserialized.type).toBe('tree');
      expect(deserialized.entries).toEqual([]);
      expect(deserialized.hash).toBe(original.hash);
    });

    it('should deserialize tree with entries', () => {
      const original = createTree([
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ]);
      
      const serialized = serializeTree(original);
      const deserialized = deserializeTree(serialized);
      
      expect(deserialized.entries).toHaveLength(1);
      expect(deserialized.entries[0]?.name).toBe('file.txt');
      expect(deserialized.hash).toBe(original.hash);
    });

    it('should round-trip correctly', () => {
      const testCases: TreeEntry[][] = [
        [],
        [{ name: 'single.txt', mode: TreeEntryMode.File, hash: dummyHash('a') }],
        [
          { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
          { name: 'b.txt', mode: TreeEntryMode.Executable, hash: dummyHash('b') },
          { name: 'dir', mode: TreeEntryMode.Directory, hash: dummyHash('c') },
        ],
      ];

      for (const entries of testCases) {
        const original = createTree(entries);
        const serialized = serializeTree(original);
        const deserialized = deserializeTree(serialized);
        
        expect(deserialized.entries.length).toBe(original.entries.length);
        expect(deserialized.hash).toBe(original.hash);
      }
    });

    it('should produce frozen object', () => {
      const original = createTree([
        { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      ]);
      
      const serialized = serializeTree(original);
      const deserialized = deserializeTree(serialized);
      
      expect(Object.isFrozen(deserialized)).toBe(true);
      expect(Object.isFrozen(deserialized.entries)).toBe(true);
    });

    it('should throw for invalid JSON', () => {
      expect(() => deserializeTree('not json')).toThrow();
    });

    it('should throw for wrong type', () => {
      const wrongType = JSON.stringify({
        type: 'blob',
        entries: [],
      });
      
      expect(() => deserializeTree(wrongType)).toThrow(/Expected type 'tree'/);
    });

    it('should throw for non-array entries', () => {
      const nonArray = JSON.stringify({
        type: 'tree',
        entries: 'not array',
      });
      
      expect(() => deserializeTree(nonArray)).toThrow(/entries must be an array/);
    });

    it('should throw for invalid entries', () => {
      const invalidEntry = JSON.stringify({
        type: 'tree',
        entries: [
          { name: '', mode: TreeEntryMode.File, hash: dummyHash('a') },
        ],
      });
      
      expect(() => deserializeTree(invalidEntry)).toThrow();
    });
  });
});

describe('findEntry Helper', () => {
  it('should find entry by name', () => {
    const tree = createTree([
      { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
      { name: 'b.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
      { name: 'dir', mode: TreeEntryMode.Directory, hash: dummyHash('c') },
    ]);
    
    const entry = findEntry(tree, 'b.txt');
    
    expect(entry).toBeDefined();
    expect(entry?.name).toBe('b.txt');
    expect(entry?.mode).toBe(TreeEntryMode.File);
  });

  it('should return undefined for non-existent entry', () => {
    const tree = createTree([
      { name: 'a.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    const entry = findEntry(tree, 'missing.txt');
    
    expect(entry).toBeUndefined();
  });

  it('should return undefined for empty tree', () => {
    const tree = createTree([]);
    
    const entry = findEntry(tree, 'any.txt');
    
    expect(entry).toBeUndefined();
  });

  it('should be case-sensitive', () => {
    const tree = createTree([
      { name: 'File.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    const found = findEntry(tree, 'File.txt');
    const notFound = findEntry(tree, 'file.txt');
    
    expect(found).toBeDefined();
    expect(notFound).toBeUndefined();
  });
});

describe('Tree Content Addressing', () => {
  it('should produce same hash for trees with same entries', () => {
    const entries: TreeEntry[] = [
      { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ];
    
    const tree1 = createTree(entries);
    const tree2 = createTree(entries);
    
    expect(tree1.hash).toBe(tree2.hash);
  });

  it('should produce different hashes for different entry names', () => {
    const tree1 = createTree([
      { name: 'file1.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    const tree2 = createTree([
      { name: 'file2.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    expect(tree1.hash).not.toBe(tree2.hash);
  });

  it('should produce different hashes for different entry hashes', () => {
    const tree1 = createTree([
      { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    const tree2 = createTree([
      { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
    ]);
    
    expect(tree1.hash).not.toBe(tree2.hash);
  });

  it('should produce different hashes for different modes', () => {
    const tree1 = createTree([
      { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    const tree2 = createTree([
      { name: 'file.txt', mode: TreeEntryMode.Executable, hash: dummyHash('a') },
    ]);
    
    expect(tree1.hash).not.toBe(tree2.hash);
  });

  it('should handle nested directory structure simulation', () => {
    // Root tree containing a subdirectory
    const subTree = createTree([
      { name: 'nested.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    const rootTree = createTree([
      { name: 'root.txt', mode: TreeEntryMode.File, hash: dummyHash('b') },
      { name: 'subdir', mode: TreeEntryMode.Directory, hash: subTree.hash },
    ]);
    
    expect(isSHA256Hash(rootTree.hash)).toBe(true);
    expect(rootTree.entries).toHaveLength(2);
    
    const subdirEntry = findEntry(rootTree, 'subdir');
    expect(subdirEntry?.mode).toBe(TreeEntryMode.Directory);
    expect(subdirEntry?.hash).toBe(subTree.hash);
  });
});

describe('Tree Type Safety', () => {
  it('should not allow mutation after creation', () => {
    const tree = createTree([
      { name: 'file.txt', mode: TreeEntryMode.File, hash: dummyHash('a') },
    ]);
    
    expect(() => {
      (tree as any).entries = [];
    }).toThrow();
    
    expect(() => {
      (tree.entries as any).push({ name: 'new.txt', mode: TreeEntryMode.File, hash: dummyHash('b') });
    }).toThrow();
  });
});

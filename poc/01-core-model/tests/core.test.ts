import { describe, test, expect, beforeEach } from '@jest/globals';
import { Blob } from '../src/blob.js';
import { Tree, TreeEntry } from '../src/tree.js';
import { Commit } from '../src/commit.js';
import { Repository } from '../src/repository.js';
import { MemoryStorage } from '../src/storage/memory.js';

describe('Core Data Model Tests', () => {
  // ============================================================================
  // Blob Tests
  // ============================================================================

  describe('Blob', () => {
    test('creates blob from string', () => {
      const content = 'Hello, World!';
      const blob = new Blob(content);

      expect(blob.content).toBeInstanceOf(Buffer);
      expect(blob.asString()).toBe(content);
      expect(blob.size).toBe(content.length);
      expect(blob.id).toBeTruthy();
      expect(blob.id.length).toBe(64); // SHA-256 hex
    });

    test('creates blob from Buffer', () => {
      const buffer = Buffer.from('Binary data', 'utf-8');
      const blob = new Blob(buffer);

      expect(blob.content).toBe(buffer);
      expect(blob.asBuffer()).toBe(buffer);
      expect(blob.size).toBe(buffer.length);
    });

    test('content-addressing: same content = same ID', () => {
      const blob1 = new Blob('identical content');
      const blob2 = new Blob('identical content');

      expect(blob1.id).toBe(blob2.id);
      expect(blob1.equals(blob2)).toBe(true);
    });

    test('different content = different ID', () => {
      const blob1 = new Blob('content A');
      const blob2 = new Blob('content B');

      expect(blob1.id).not.toBe(blob2.id);
      expect(blob1.equals(blob2)).toBe(false);
    });

    test('serialization round-trip', () => {
      const original = new Blob('Test content for serialization');
      const serialized = original.serialize();
      const deserialized = Blob.deserialize(serialized);

      expect(deserialized.id).toBe(original.id);
      expect(deserialized.asString()).toBe(original.asString());
      expect(deserialized.size).toBe(original.size);
    });

    test('detects hash mismatch on deserialize', () => {
      const blob = new Blob('original');
      const serialized = blob.serialize();
      const tampered = serialized.replace(blob.id, 'a'.repeat(64));

      expect(() => Blob.deserialize(tampered)).toThrow('Hash mismatch');
    });

    test('handles empty content', () => {
      const blob = new Blob('');
      expect(blob.size).toBe(0);
      expect(blob.asString()).toBe('');
      expect(blob.id).toBeTruthy();
    });

    test('handles binary content', () => {
      const binary = Buffer.from([0x00, 0x01, 0xFF, 0xFE]);
      const blob = new Blob(binary);
      
      expect(blob.size).toBe(4);
      expect(blob.asBuffer()).toEqual(binary);
    });
  });

  // ============================================================================
  // Tree Tests
  // ============================================================================

  describe('Tree', () => {
    let blob1: Blob;
    let blob2: Blob;

    beforeEach(() => {
      blob1 = new Blob('file1 content');
      blob2 = new Blob('file2 content');
    });

    test('creates empty tree', () => {
      const tree = new Tree([]);
      expect(tree.entries.size).toBe(0);
      expect(tree.id).toBeTruthy();
    });

    test('creates tree with blob entries', () => {
      const tree = new Tree([
        { name: 'file1.txt', id: blob1.id, type: 'blob' },
        { name: 'file2.txt', id: blob2.id, type: 'blob' },
      ]);

      expect(tree.entries.size).toBe(2);
      expect(tree.getEntry('file1.txt')).toEqual({
        name: 'file1.txt',
        id: blob1.id,
        type: 'blob',
      });
    });

    test('creates nested tree structure', () => {
      const subTree = new Tree([
        { name: 'nested.txt', id: blob1.id, type: 'blob' },
      ]);

      const rootTree = new Tree([
        { name: 'root.txt', id: blob2.id, type: 'blob' },
        { name: 'subdir', id: subTree.id, type: 'tree' },
      ]);

      expect(rootTree.entries.size).toBe(2);
      expect(rootTree.getEntry('subdir')?.type).toBe('tree');
    });

    test('content-addressing: same structure = same ID', () => {
      const tree1 = new Tree([
        { name: 'a.txt', id: blob1.id, type: 'blob' },
        { name: 'b.txt', id: blob2.id, type: 'blob' },
      ]);

      const tree2 = new Tree([
        { name: 'a.txt', id: blob1.id, type: 'blob' },
        { name: 'b.txt', id: blob2.id, type: 'blob' },
      ]);

      expect(tree1.id).toBe(tree2.id);
    });

    test('order-independent hashing', () => {
      const tree1 = new Tree([
        { name: 'a.txt', id: blob1.id, type: 'blob' },
        { name: 'b.txt', id: blob2.id, type: 'blob' },
      ]);

      const tree2 = new Tree([
        { name: 'b.txt', id: blob2.id, type: 'blob' },
        { name: 'a.txt', id: blob1.id, type: 'blob' },
      ]);

      expect(tree1.id).toBe(tree2.id);
    });

    test('validates entry names', () => {
      expect(() => {
        new Tree([{ name: 'has/slash', id: blob1.id, type: 'blob' }]);
      }).toThrow("cannot contain '/'");

      expect(() => {
        new Tree([{ name: '.', id: blob1.id, type: 'blob' }]);
      }).toThrow('Invalid tree entry name');

      expect(() => {
        new Tree([{ name: '..', id: blob1.id, type: 'blob' }]);
      }).toThrow('Invalid tree entry name');

      expect(() => {
        new Tree([{ name: '', id: blob1.id, type: 'blob' }]);
      }).toThrow('Invalid tree entry name');
    });

    test('filters entries by type', () => {
      const subTree = new Tree([]);
      const tree = new Tree([
        { name: 'file.txt', id: blob1.id, type: 'blob' },
        { name: 'dir', id: subTree.id, type: 'tree' },
      ]);

      expect(tree.getBlobs()).toHaveLength(1);
      expect(tree.getTrees()).toHaveLength(1);
      expect(tree.getBlobs()[0].name).toBe('file.txt');
      expect(tree.getTrees()[0].name).toBe('dir');
    });

    test('builder pattern works', () => {
      const tree = Tree.builder()
        .addBlob('file1.txt', blob1.id)
        .addBlob('file2.txt', blob2.id)
        .build();

      expect(tree.entries.size).toBe(2);
      expect(tree.hasEntry('file1.txt')).toBe(true);
    });

    test('serialization round-trip', () => {
      const original = new Tree([
        { name: 'file.txt', id: blob1.id, type: 'blob' },
      ]);

      const serialized = original.serialize();
      const deserialized = Tree.deserialize(serialized);

      expect(deserialized.id).toBe(original.id);
      expect(deserialized.entries.size).toBe(original.entries.size);
    });
  });

  // ============================================================================
  // Commit Tests
  // ============================================================================

  describe('Commit', () => {
    let tree: Tree;

    beforeEach(() => {
      const blob = new Blob('test content');
      tree = new Tree([{ name: 'file.txt', id: blob.id, type: 'blob' }]);
    });

    test('creates root commit (no parents)', () => {
      const commit = new Commit(tree.id, 'Initial commit');

      expect(commit.treeId).toBe(tree.id);
      expect(commit.message).toBe('Initial commit');
      expect(commit.parentIds).toEqual([]);
      expect(commit.isRoot()).toBe(true);
      expect(commit.isMerge()).toBe(false);
      expect(commit.timestamp).toBeTruthy();
    });

    test('creates commit with one parent', () => {
      const parent = new Commit(tree.id, 'Parent commit');
      const child = new Commit(tree.id, 'Child commit', [parent.id]);

      expect(child.parentIds).toEqual([parent.id]);
      expect(child.isRoot()).toBe(false);
      expect(child.isMerge()).toBe(false);
      expect(child.getParentCount()).toBe(1);
    });

    test('creates merge commit (multiple parents)', () => {
      const parent1 = new Commit(tree.id, 'Parent 1');
      const parent2 = new Commit(tree.id, 'Parent 2');
      const merge = new Commit(tree.id, 'Merge commit', [parent1.id, parent2.id]);

      expect(merge.parentIds).toHaveLength(2);
      expect(merge.isMerge()).toBe(true);
      expect(merge.isRoot()).toBe(false);
    });

    test('stores custom metadata', () => {
      const commit = new Commit(
        tree.id,
        'Test commit',
        [],
        { author: 'Alice', tags: ['v1.0'], custom: 'data' }
      );

      expect(commit.metadata.author).toBe('Alice');
      expect(commit.metadata.tags).toEqual(['v1.0']);
      expect(commit.metadata.custom).toBe('data');
    });

    test('content-addressing: same data = same ID', () => {
      const commit1 = new Commit(tree.id, 'Message', [], { timestamp: 1000 });
      const commit2 = new Commit(tree.id, 'Message', [], { timestamp: 1000 });

      expect(commit1.id).toBe(commit2.id);
    });

    test('different timestamps = different IDs', () => {
      const commit1 = new Commit(tree.id, 'Message', [], { timestamp: 1000 });
      const commit2 = new Commit(tree.id, 'Message', [], { timestamp: 2000 });

      expect(commit1.id).not.toBe(commit2.id);
    });

    test('builder pattern works', () => {
      const commit = Commit.builder()
        .setTree(tree.id)
        .setMessage('Built commit')
        .setAuthor('Bob')
        .addMetadata('tag', 'v1.0')
        .build();

      expect(commit.message).toBe('Built commit');
      expect(commit.metadata.author).toBe('Bob');
      expect(commit.metadata.tag).toBe('v1.0');
    });

    test('builder validates required fields', () => {
      expect(() => {
        Commit.builder().build();
      }).toThrow('Tree ID is required');

      expect(() => {
        Commit.builder().setTree(tree.id).build();
      }).toThrow('Message is required');
    });

    test('serialization round-trip', () => {
      const original = new Commit(
        tree.id,
        'Test',
        [],
        { author: 'Test', timestamp: 1000 }
      );

      const serialized = original.serialize();
      const deserialized = Commit.deserialize(serialized);

      expect(deserialized.id).toBe(original.id);
      expect(deserialized.message).toBe(original.message);
      expect(deserialized.metadata.author).toBe(original.metadata.author);
    });
  });

  // ============================================================================
  // Repository Tests
  // ============================================================================

  describe('Repository', () => {
    let repo: Repository;
    let storage: MemoryStorage;

    beforeEach(() => {
      storage = new MemoryStorage();
      repo = new Repository(storage);
    });

    test('stores and retrieves blobs', async () => {
      const blob = new Blob('test content');
      const id = await repo.putBlob(blob);

      expect(id).toBe(blob.id);

      const retrieved = await repo.getBlob(id);
      expect(retrieved).toBeTruthy();
      expect(retrieved?.asString()).toBe('test content');
    });

    test('deduplicates identical blobs', async () => {
      const blob1 = new Blob('same content');
      const blob2 = new Blob('same content');

      await repo.putBlob(blob1);
      await repo.putBlob(blob2);

      const stats = storage.getStats();
      expect(stats.count).toBe(1); // Only stored once
    });

    test('stores and retrieves trees', async () => {
      const blob = await repo.createBlob('file content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const retrieved = await repo.getTree(tree.id);
      expect(retrieved).toBeTruthy();
      expect(retrieved?.entries.size).toBe(1);
    });

    test('validates tree references', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const isValid = await repo.validateTree(tree);
      expect(isValid).toBe(true);
    });

    test('detects missing tree references', async () => {
      const fakeId = 'a'.repeat(64);
      const tree = new Tree([
        { name: 'missing.txt', id: fakeId, type: 'blob' },
      ]);

      const isValid = await repo.validateTree(tree);
      expect(isValid).toBe(false);
    });

    test('creates commits with validation', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const commit = await repo.createCommit(tree.id, 'Initial commit');

      expect(commit.treeId).toBe(tree.id);
      expect(commit.message).toBe('Initial commit');

      const retrieved = await repo.getCommit(commit.id);
      expect(retrieved).toBeTruthy();
    });

    test('validates parent commits exist', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const fakeParentId = 'a'.repeat(64);

      await expect(
        repo.createCommit(tree.id, 'Bad commit', [fakeParentId])
      ).rejects.toThrow('not found');
    });

    test('builds commit chain', async () => {
      const blob1 = await repo.createBlob('v1');
      const tree1 = await repo.createTree([
        { name: 'file.txt', id: blob1.id, type: 'blob' },
      ]);
      const commit1 = await repo.createCommit(tree1.id, 'Commit 1');

      const blob2 = await repo.createBlob('v2');
      const tree2 = await repo.createTree([
        { name: 'file.txt', id: blob2.id, type: 'blob' },
      ]);
      const commit2 = await repo.createCommit(tree2.id, 'Commit 2', [commit1.id]);

      const blob3 = await repo.createBlob('v3');
      const tree3 = await repo.createTree([
        { name: 'file.txt', id: blob3.id, type: 'blob' },
      ]);
      const commit3 = await repo.createCommit(tree3.id, 'Commit 3', [commit2.id]);

      expect(commit2.parentIds).toEqual([commit1.id]);
      expect(commit3.parentIds).toEqual([commit2.id]);
    });

    test('retrieves commit history', async () => {
      // Build chain: commit1 -> commit2 -> commit3
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const commit1 = await repo.createCommit(tree.id, 'Commit 1');
      const commit2 = await repo.createCommit(tree.id, 'Commit 2', [commit1.id]);
      const commit3 = await repo.createCommit(tree.id, 'Commit 3', [commit2.id]);

      const history = await repo.getHistory(commit3.id);

      expect(history).toHaveLength(3);
      expect(history[0].id).toBe(commit3.id);
      expect(history[1].id).toBe(commit2.id);
      expect(history[2].id).toBe(commit1.id);
    });

    test('limits history retrieval', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const commit1 = await repo.createCommit(tree.id, 'Commit 1');
      const commit2 = await repo.createCommit(tree.id, 'Commit 2', [commit1.id]);
      const commit3 = await repo.createCommit(tree.id, 'Commit 3', [commit2.id]);

      const history = await repo.getHistory(commit3.id, 2);

      expect(history).toHaveLength(2);
      expect(history[0].id).toBe(commit3.id);
      expect(history[1].id).toBe(commit2.id);
    });

    test('walks tree recursively', async () => {
      const blob1 = await repo.createBlob('file1');
      const blob2 = await repo.createBlob('file2');
      const blob3 = await repo.createBlob('file3');

      const subTree = await repo.createTree([
        { name: 'nested.txt', id: blob2.id, type: 'blob' },
      ]);

      const rootTree = await repo.createTree([
        { name: 'root.txt', id: blob1.id, type: 'blob' },
        { name: 'subdir', id: subTree.id, type: 'tree' },
        { name: 'another.txt', id: blob3.id, type: 'blob' },
      ]);

      const { blobs, trees } = await repo.walkTree(rootTree.id);

      expect(blobs).toHaveLength(3);
      expect(trees).toHaveLength(2); // rootTree + subTree
      expect(blobs).toContain(blob1.id);
      expect(blobs).toContain(blob2.id);
      expect(blobs).toContain(blob3.id);
    });

    test('gets commit objects', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);
      const commit = await repo.createCommit(tree.id, 'Test');

      const objects = await repo.getCommitObjects(commit.id);

      expect(objects.commit.id).toBe(commit.id);
      expect(objects.blobs).toContain(blob.id);
      expect(objects.trees).toContain(tree.id);
    });

    test('provides repository statistics', async () => {
      await repo.createBlob('blob1');
      await repo.createBlob('blob2');

      const blob3 = await repo.createBlob('blob3');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob3.id, type: 'blob' },
      ]);
      await repo.createCommit(tree.id, 'Commit');

      const stats = await repo.getStats();

      expect(stats.blobs).toBe(3);
      expect(stats.trees).toBe(1);
      expect(stats.commits).toBe(1);
      expect(stats.totalObjects).toBe(5);
    });

    test('handles merge commits', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const commit1 = await repo.createCommit(tree.id, 'Branch 1');
      const commit2 = await repo.createCommit(tree.id, 'Branch 2');
      const merge = await repo.createCommit(
        tree.id,
        'Merge branches',
        [commit1.id, commit2.id]
      );

      expect(merge.isMerge()).toBe(true);
      expect(merge.parentIds).toEqual([commit1.id, commit2.id]);
    });

    test('prevents circular references in history', async () => {
      // This is inherently prevented by the design:
      // commits are immutable and can only reference existing commits
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      const commit1 = await repo.createCommit(tree.id, 'C1');
      const commit2 = await repo.createCommit(tree.id, 'C2', [commit1.id]);

      // Cannot create commit3 with commit2 as parent and then
      // modify commit1 to have commit3 as parent - commits are immutable
      const commit3 = await repo.createCommit(tree.id, 'C3', [commit2.id]);

      const history = await repo.getHistory(commit3.id);
      expect(history).toHaveLength(3);
    });
  });

  // ============================================================================
  // Integration / Performance Tests
  // ============================================================================

  describe('Integration Scenarios', () => {
    let repo: Repository;

    beforeEach(() => {
      repo = new Repository(new MemoryStorage());
    });

    test('simulates AI code generation workflow', async () => {
      // Initial generation
      const shader1 = await repo.createBlob('void main() { /* initial shader */ }');
      const config1 = await repo.createBlob(JSON.stringify({ effect: 'sparkle' }));
      const tree1 = await repo.createTree([
        { name: 'shader.glsl', id: shader1.id, type: 'blob' },
        { name: 'config.json', id: config1.id, type: 'blob' },
      ]);
      const commit1 = await repo.createCommit(tree1.id, 'Initial sparkle effect', [], {
        prompt: 'Create a sparkly particle effect',
        model: 'gpt-4',
      });

      // Refinement
      const shader2 = await repo.createBlob('void main() { /* with rainbow */ }');
      const tree2 = await repo.createTree([
        { name: 'shader.glsl', id: shader2.id, type: 'blob' },
        { name: 'config.json', id: config1.id, type: 'blob' },
      ]);
      const commit2 = await repo.createCommit(tree2.id, 'Add rainbow colors', [commit1.id], {
        prompt: 'add rainbow colors',
        model: 'gpt-4',
      });

      // Verify history
      const history = await repo.getHistory(commit2.id);
      expect(history).toHaveLength(2);
      expect(history[0].metadata.prompt).toBe('add rainbow colors');
      expect(history[1].metadata.prompt).toBe('Create a sparkly particle effect');
    });

    test('handles nested directory structures', async () => {
      // Create src/utils/helper.ts structure
      const helperBlob = await repo.createBlob('export function help() {}');
      const utilsTree = await repo.createTree([
        { name: 'helper.ts', id: helperBlob.id, type: 'blob' },
      ]);

      const mainBlob = await repo.createBlob('import { help } from "./utils/helper"');
      const srcTree = await repo.createTree([
        { name: 'main.ts', id: mainBlob.id, type: 'blob' },
        { name: 'utils', id: utilsTree.id, type: 'tree' },
      ]);

      const readmeBlob = await repo.createBlob('# Project');
      const rootTree = await repo.createTree([
        { name: 'README.md', id: readmeBlob.id, type: 'blob' },
        { name: 'src', id: srcTree.id, type: 'tree' },
      ]);

      const commit = await repo.createCommit(rootTree.id, 'Project structure');

      const { blobs, trees } = await repo.walkTree(rootTree.id);
      expect(blobs).toHaveLength(3);
      expect(trees).toHaveLength(3); // root, src, utils
    });

    test('performance: handles many commits', async () => {
      const blob = await repo.createBlob('content');
      const tree = await repo.createTree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);

      let previousCommit = await repo.createCommit(tree.id, 'Commit 0');

      // Create chain of 100 commits
      const startTime = Date.now();
      for (let i = 1; i < 100; i++) {
        previousCommit = await repo.createCommit(
          tree.id,
          `Commit ${i}`,
          [previousCommit.id]
        );
      }
      const createTime = Date.now() - startTime;

      // Retrieve history
      const historyStart = Date.now();
      const history = await repo.getHistory(previousCommit.id);
      const historyTime = Date.now() - historyStart;

      expect(history).toHaveLength(100);
      expect(createTime).toBeLessThan(1000); // Should be fast
      expect(historyTime).toBeLessThan(500); // Should be fast

      console.log(`  Created 100 commits in ${createTime}ms`);
      console.log(`  Retrieved history in ${historyTime}ms`);
    });

    test('performance: handles large blobs', async () => {
      // Create 1MB blob
      const largeContent = 'x'.repeat(1024 * 1024);
      const startTime = Date.now();
      const blob = await repo.createBlob(largeContent);
      const createTime = Date.now() - startTime;

      const retrieveStart = Date.now();
      const retrieved = await repo.getBlob(blob.id);
      const retrieveTime = Date.now() - retrieveStart;

      expect(retrieved?.size).toBe(1024 * 1024);
      expect(createTime).toBeLessThan(500);
      expect(retrieveTime).toBeLessThan(100);

      console.log(`  Created 1MB blob in ${createTime}ms`);
      console.log(`  Retrieved 1MB blob in ${retrieveTime}ms`);
    });
  });
});

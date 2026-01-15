import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  Blob,
  Tree,
  Commit,
  Repository,
  MergeEngine,
  ConflictType,
} from '../src/index.js';

describe('Merge Algorithm POC', () => {
  let repo: Repository;
  let merger: MergeEngine;

  beforeEach(() => {
    repo = new Repository();
    merger = new MergeEngine(repo);
  });

  describe('Fast-Forward Merges', () => {
    it('should detect fast-forward when theirs is ahead', () => {
      // Base commit
      const blob1 = new Blob('Hello World');
      repo.storeBlob(blob1);
      
      const tree1 = new Tree([
        { name: 'file.txt', id: blob1.id, type: 'blob' },
      ]);
      repo.storeTree(tree1);
      
      const commit1 = new Commit(tree1.id, 'Initial commit');
      repo.storeCommit(commit1);

      // Theirs commit (ahead)
      const blob2 = new Blob('Hello World Updated');
      repo.storeBlob(blob2);
      
      const tree2 = new Tree([
        { name: 'file.txt', id: blob2.id, type: 'blob' },
      ]);
      repo.storeTree(tree2);
      
      const commit2 = new Commit(tree2.id, 'Update file', [commit1.id]);
      repo.storeCommit(commit2);

      // Merge: base=commit1, ours=commit1, theirs=commit2 (fast-forward)
      const result = merger.mergeCommits(commit1.id, commit1.id, commit2.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
      expect(result.treeId).toBe(tree2.id);
    });

    it('should detect when ours is already up-to-date', () => {
      const blob1 = new Blob('Content');
      repo.storeBlob(blob1);
      
      const tree1 = new Tree([
        { name: 'file.txt', id: blob1.id, type: 'blob' },
      ]);
      repo.storeTree(tree1);
      
      const commit1 = new Commit(tree1.id, 'Base');
      repo.storeCommit(commit1);
      
      const commit2 = new Commit(tree1.id, 'Ours', [commit1.id]);
      repo.storeCommit(commit2);

      // Merge: base=commit1, ours=commit2, theirs=commit1 (already merged)
      const result = merger.mergeCommits(commit1.id, commit2.id, commit1.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
    });
  });

  describe('Three-Way Merges - Auto-Resolution', () => {
    it('should auto-merge when only one side changed', () => {
      // Base
      const baseBlob = new Blob('Line 1\nLine 2\nLine 3');
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'file.txt', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours (unchanged)
      const oursCommit = new Commit(baseTree.id, 'Ours', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs (changed)
      const theirsBlob = new Blob('Line 1\nLine 2 Modified\nLine 3');
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'file.txt', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Theirs', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
      
      // Verify merged content
      const mergedTree = repo.getTree(result.treeId!);
      const mergedEntry = mergedTree!.getEntry('file.txt');
      const mergedBlob = repo.getBlob(mergedEntry!.id);
      
      expect(mergedBlob!.asString()).toBe('Line 1\nLine 2 Modified\nLine 3');
    });

    it('should auto-merge when both sides made same change', () => {
      // Base
      const baseBlob = new Blob('Original');
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'file.txt', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Both sides make identical change
      const changedBlob = new Blob('Modified');
      repo.storeBlob(changedBlob);
      
      const oursTree = new Tree([
        { name: 'file.txt', id: changedBlob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const theirsTree = new Tree([
        { name: 'file.txt', id: changedBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const oursCommit = new Commit(oursTree.id, 'Ours', [baseCommit.id]);
      repo.storeCommit(oursCommit);
      
      const theirsCommit = new Commit(theirsTree.id, 'Theirs', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
    });

    it('should auto-merge non-overlapping line changes', () => {
      // Base: three lines
      const baseBlob = new Blob('Line 1\nLine 2\nLine 3');
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'file.txt', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: modify line 1
      const oursBlob = new Blob('Line 1 Modified\nLine 2\nLine 3');
      repo.storeBlob(oursBlob);
      
      const oursTree = new Tree([
        { name: 'file.txt', id: oursBlob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Ours', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: modify line 3
      const theirsBlob = new Blob('Line 1\nLine 2\nLine 3 Modified');
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'file.txt', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Theirs', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
      
      // Verify both changes are in merged result
      const mergedTree = repo.getTree(result.treeId!);
      const mergedEntry = mergedTree!.getEntry('file.txt');
      const mergedBlob = repo.getBlob(mergedEntry!.id);
      const merged = mergedBlob!.asString();
      
      expect(merged).toContain('Line 1 Modified');
      expect(merged).toContain('Line 3 Modified');
    });
  });

  describe('Conflicts - Manual Resolution Required', () => {
    it('should detect MODIFY_MODIFY conflict', () => {
      // Base
      const baseBlob = new Blob('Original line');
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'file.txt', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: modify line one way
      const oursBlob = new Blob('Modified by ours');
      repo.storeBlob(oursBlob);
      
      const oursTree = new Tree([
        { name: 'file.txt', id: oursBlob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Ours', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: modify line differently
      const theirsBlob = new Blob('Modified by theirs');
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'file.txt', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Theirs', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(false);
      expect(result.hasConflicts()).toBe(true);
      expect(result.conflicts).toHaveLength(1);
      expect(result.conflicts[0].path).toBe('file.txt');
    });

    it('should detect DELETE_MODIFY conflict', () => {
      // Base
      const baseBlob = new Blob('Content');
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'file.txt', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: delete file
      const oursTree = new Tree([]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Delete file', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: modify file
      const theirsBlob = new Blob('Modified content');
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'file.txt', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Modify file', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(false);
      expect(result.hasConflicts()).toBe(true);
      expect(result.conflicts[0].type).toBe(ConflictType.DELETE_MODIFY);
    });

    it('should detect ADD_ADD conflict with different content', () => {
      // Base: no file
      const baseTree = new Tree([]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: add file with content A
      const oursBlob = new Blob('Content A');
      repo.storeBlob(oursBlob);
      
      const oursTree = new Tree([
        { name: 'newfile.txt', id: oursBlob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Add A', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: add file with content B
      const theirsBlob = new Blob('Content B');
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'newfile.txt', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Add B', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(false);
      expect(result.hasConflicts()).toBe(true);
    });
  });

  describe('JSON Merging', () => {
    it('should merge non-conflicting JSON field changes', () => {
      // Base JSON
      const baseJson = JSON.stringify({ a: 1, b: 2, c: 3 }, null, 2);
      const baseBlob = new Blob(baseJson);
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'config.json', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: change field 'a'
      const oursJson = JSON.stringify({ a: 10, b: 2, c: 3 }, null, 2);
      const oursBlob = new Blob(oursJson);
      repo.storeBlob(oursBlob);
      
      const oursTree = new Tree([
        { name: 'config.json', id: oursBlob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Change a', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: change field 'c'
      const theirsJson = JSON.stringify({ a: 1, b: 2, c: 30 }, null, 2);
      const theirsBlob = new Blob(theirsJson);
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'config.json', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Change c', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
      
      // Verify merged JSON has both changes
      const mergedTree = repo.getTree(result.treeId!);
      const mergedEntry = mergedTree!.getEntry('config.json');
      const mergedBlob = repo.getBlob(mergedEntry!.id);
      const mergedObj = JSON.parse(mergedBlob!.asString());
      
      expect(mergedObj.a).toBe(10);  // From ours
      expect(mergedObj.b).toBe(2);   // Unchanged
      expect(mergedObj.c).toBe(30);  // From theirs
    });

    it('should detect JSON field conflict', () => {
      // Base
      const baseJson = JSON.stringify({ value: 100 }, null, 2);
      const baseBlob = new Blob(baseJson);
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'data.json', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: change value
      const oursJson = JSON.stringify({ value: 200 }, null, 2);
      const oursBlob = new Blob(oursJson);
      repo.storeBlob(oursBlob);
      
      const oursTree = new Tree([
        { name: 'data.json', id: oursBlob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Set to 200', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: change value differently
      const theirsJson = JSON.stringify({ value: 300 }, null, 2);
      const theirsBlob = new Blob(theirsJson);
      repo.storeBlob(theirsBlob);
      
      const theirsTree = new Tree([
        { name: 'data.json', id: theirsBlob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Set to 300', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(false);
      expect(result.hasConflicts()).toBe(true);
    });
  });

  describe('Tree Structure Merging', () => {
    it('should merge new files added in different branches', () => {
      // Base: one file
      const baseBlob = new Blob('base');
      repo.storeBlob(baseBlob);
      
      const baseTree = new Tree([
        { name: 'base.txt', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: add file1
      const file1Blob = new Blob('file1 content');
      repo.storeBlob(file1Blob);
      
      const oursTree = new Tree([
        { name: 'base.txt', id: baseBlob.id, type: 'blob' },
        { name: 'file1.txt', id: file1Blob.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Add file1', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: add file2
      const file2Blob = new Blob('file2 content');
      repo.storeBlob(file2Blob);
      
      const theirsTree = new Tree([
        { name: 'base.txt', id: baseBlob.id, type: 'blob' },
        { name: 'file2.txt', id: file2Blob.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Add file2', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);
      
      // Verify merged tree has all three files
      const mergedTree = repo.getTree(result.treeId!);
      expect(mergedTree!.hasEntry('base.txt')).toBe(true);
      expect(mergedTree!.hasEntry('file1.txt')).toBe(true);
      expect(mergedTree!.hasEntry('file2.txt')).toBe(true);
    });
  });

  describe('Common Ancestor Finding', () => {
    it('should find direct parent as common ancestor', () => {
      const blob = new Blob('content');
      repo.storeBlob(blob);
      
      const tree = new Tree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);
      repo.storeTree(tree);
      
      const commit1 = new Commit(tree.id, 'Commit 1');
      repo.storeCommit(commit1);
      
      const commit2 = new Commit(tree.id, 'Commit 2', [commit1.id]);
      repo.storeCommit(commit2);
      
      const commit3 = new Commit(tree.id, 'Commit 3', [commit1.id]);
      repo.storeCommit(commit3);

      const ancestor = merger.findCommonAncestor(commit2.id, commit3.id);
      
      expect(ancestor).toBe(commit1.id);
    });

    it('should find ancestor in longer history', () => {
      const blob = new Blob('content');
      repo.storeBlob(blob);
      
      const tree = new Tree([
        { name: 'file.txt', id: blob.id, type: 'blob' },
      ]);
      repo.storeTree(tree);
      
      // Linear history: c1 <- c2 <- c3
      //                      <- c4
      const c1 = new Commit(tree.id, 'C1');
      repo.storeCommit(c1);
      
      const c2 = new Commit(tree.id, 'C2', [c1.id]);
      repo.storeCommit(c2);
      
      const c3 = new Commit(tree.id, 'C3', [c2.id]);
      repo.storeCommit(c3);
      
      const c4 = new Commit(tree.id, 'C4', [c2.id]);
      repo.storeCommit(c4);

      const ancestor = merger.findCommonAncestor(c3.id, c4.id);
      
      expect(ancestor).toBe(c2.id);
    });
  });

  describe('Merge Statistics', () => {
    it('should provide accurate merge statistics', () => {
      // Base: 2 files
      const blob1 = new Blob('file1');
      const blob2 = new Blob('file2');
      repo.storeBlob(blob1);
      repo.storeBlob(blob2);
      
      const baseTree = new Tree([
        { name: 'file1.txt', id: blob1.id, type: 'blob' },
        { name: 'file2.txt', id: blob2.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);
      
      const baseCommit = new Commit(baseTree.id, 'Base');
      repo.storeCommit(baseCommit);

      // Ours: modify file1, add file3
      const blob1Modified = new Blob('file1 modified');
      const blob3 = new Blob('file3');
      repo.storeBlob(blob1Modified);
      repo.storeBlob(blob3);
      
      const oursTree = new Tree([
        { name: 'file1.txt', id: blob1Modified.id, type: 'blob' },
        { name: 'file2.txt', id: blob2.id, type: 'blob' },
        { name: 'file3.txt', id: blob3.id, type: 'blob' },
      ]);
      repo.storeTree(oursTree);
      
      const oursCommit = new Commit(oursTree.id, 'Ours changes', [baseCommit.id]);
      repo.storeCommit(oursCommit);

      // Theirs: delete file2
      const theirsTree = new Tree([
        { name: 'file1.txt', id: blob1.id, type: 'blob' },
      ]);
      repo.storeTree(theirsTree);
      
      const theirsCommit = new Commit(theirsTree.id, 'Delete file2', [baseCommit.id]);
      repo.storeCommit(theirsCommit);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, oursCommit.id, theirsCommit.id);

      expect(result.stats.filesChanged).toBeGreaterThan(0);
      expect(result.stats.additions).toBeGreaterThan(0);
      expect(result.stats.deletions).toBeGreaterThan(0);
    });
  });
});

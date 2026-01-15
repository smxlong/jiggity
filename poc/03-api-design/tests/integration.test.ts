/**
 * Integration Tests: End-to-end workflows
 */

import { Jigitty, Repository } from '../src/index.js';

describe('Integration Tests: Complete Workflows', () => {
  let repo: Repository;

  beforeEach(async () => {
    repo = await Jigitty.init();
  });

  // ==========================================================================
  // Basic File Operations Workflow
  // ==========================================================================

  describe('Basic File Operations', () => {
    it('should handle write, read, commit workflow', async () => {
      // Write file
      await repo.writeFile('hello.txt', 'Hello, World!');
      
      // Commit
      const commitId = await repo.commit({ message: 'Add hello.txt' });
      expect(commitId).toBeTruthy();
      expect(typeof commitId).toBe('string');

      // Read file
      const content = await repo.readFile('hello.txt');
      expect(content).toBe('Hello, World!');
    });

    it('should handle multiple files', async () => {
      await repo.writeFile('file1.txt', 'Content 1');
      await repo.writeFile('file2.txt', 'Content 2');
      await repo.writeFile('file3.txt', 'Content 3');

      const commit1 = await repo.commit({ message: 'Add files' });

      const files = await repo.listFiles();
      expect(files).toHaveLength(3);
      expect(files).toContain('file1.txt');
      expect(files).toContain('file2.txt');
      expect(files).toContain('file3.txt');
    });

    it('should handle nested directories', async () => {
      await repo.writeFile('src/index.ts', 'export {}');
      await repo.writeFile('src/utils/helper.ts', 'export const help = () => {}');
      await repo.writeFile('README.md', '# Project');

      await repo.commit({ message: 'Add project structure' });

      const files = await repo.listFiles();
      expect(files).toContain('src/index.ts');
      expect(files).toContain('src/utils/helper.ts');
      expect(files).toContain('README.md');
    });

    it('should handle file modifications', async () => {
      await repo.writeFile('data.json', '{"version": 1}');
      await repo.commit({ message: 'Initial version' });

      await repo.writeFile('data.json', '{"version": 2}');
      await repo.commit({ message: 'Update version' });

      const content = await repo.readFile('data.json');
      expect(content).toBe('{"version": 2}');
    });

    it('should handle file deletions', async () => {
      await repo.writeFile('temp.txt', 'temporary');
      await repo.commit({ message: 'Add temp file' });

      await repo.deleteFile('temp.txt');
      await repo.commit({ message: 'Remove temp file' });

      const files = await repo.listFiles();
      expect(files).not.toContain('temp.txt');
    });
  });

  // ==========================================================================
  // Branching Workflow
  // ==========================================================================

  describe('Branching Workflow', () => {
    it('should create and list branches', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial commit' });

      await repo.branch('feature-1');
      await repo.branch('feature-2');

      const branches = await repo.branches();
      expect(branches).toHaveLength(3); // main, feature-1, feature-2
      
      const branchNames = branches.map(b => b.name);
      expect(branchNames).toContain('main');
      expect(branchNames).toContain('feature-1');
      expect(branchNames).toContain('feature-2');

      const mainBranch = branches.find(b => b.name === 'main');
      expect(mainBranch?.current).toBe(true);
    });

    it('should switch between branches', async () => {
      await repo.writeFile('file.txt', 'main content');
      await repo.commit({ message: 'Main commit' });

      await repo.branch('feature');
      await repo.checkout('feature');

      const branches = await repo.branches();
      const featureBranch = branches.find(b => b.name === 'feature');
      expect(featureBranch?.current).toBe(true);

      await repo.checkout('main');
      const branchesAfter = await repo.branches();
      const mainBranch = branchesAfter.find(b => b.name === 'main');
      expect(mainBranch?.current).toBe(true);
    });

    it('should isolate changes in branches', async () => {
      await repo.writeFile('shared.txt', 'shared');
      await repo.commit({ message: 'Initial' });

      // Branch 1
      await repo.branch('branch-1');
      await repo.checkout('branch-1');
      await repo.writeFile('branch1.txt', 'branch 1 content');
      await repo.commit({ message: 'Branch 1 changes' });

      // Branch 2
      await repo.checkout('main');
      await repo.branch('branch-2');
      await repo.checkout('branch-2');
      await repo.writeFile('branch2.txt', 'branch 2 content');
      await repo.commit({ message: 'Branch 2 changes' });

      // Check branch 1
      await repo.checkout('branch-1');
      let files = await repo.listFiles();
      expect(files).toContain('branch1.txt');
      expect(files).not.toContain('branch2.txt');

      // Check branch 2
      await repo.checkout('branch-2');
      files = await repo.listFiles();
      expect(files).toContain('branch2.txt');
      expect(files).not.toContain('branch1.txt');

      // Check main
      await repo.checkout('main');
      files = await repo.listFiles();
      expect(files).not.toContain('branch1.txt');
      expect(files).not.toContain('branch2.txt');
    });

    it('should prevent checkout with uncommitted changes', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.branch('feature');
      
      await repo.writeFile('uncommitted.txt', 'uncommitted');
      
      await expect(repo.checkout('feature')).rejects.toThrow('uncommitted changes');
    });

    it('should delete branches', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.branch('temp-branch');
      await repo.deleteBranch('temp-branch');

      const branches = await repo.branches();
      const branchNames = branches.map(b => b.name);
      expect(branchNames).not.toContain('temp-branch');
    });

    it('should prevent deleting current branch', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await expect(repo.deleteBranch('main')).rejects.toThrow('current branch');
    });
  });

  // ==========================================================================
  // Merging Workflow
  // ==========================================================================

  describe('Merging Workflow', () => {
    it('should fast-forward merge', async () => {
      await repo.writeFile('file.txt', 'initial');
      await repo.commit({ message: 'Initial' });

      await repo.branch('feature');
      await repo.checkout('feature');
      await repo.writeFile('feature.txt', 'feature content');
      await repo.commit({ message: 'Add feature' });

      await repo.checkout('main');
      const result = await repo.merge('feature');

      expect(result.success).toBe(true);
      expect(result.message).toContain('Fast-forward');

      const files = await repo.listFiles();
      expect(files).toContain('feature.txt');
    });

    it('should merge non-conflicting changes', async () => {
      // Initial state
      await repo.writeFile('file1.txt', 'content 1');
      await repo.writeFile('file2.txt', 'content 2');
      await repo.commit({ message: 'Initial' });

      // Branch 1: modify file1
      await repo.branch('branch1');
      await repo.checkout('branch1');
      await repo.writeFile('file1.txt', 'modified in branch1');
      await repo.commit({ message: 'Modify file1' });

      // Main: modify file2
      await repo.checkout('main');
      await repo.writeFile('file2.txt', 'modified in main');
      await repo.commit({ message: 'Modify file2' });

      // Merge
      const result = await repo.merge('branch1');
      expect(result.success).toBe(true);

      // Check both modifications present
      const file1 = await repo.readFile('file1.txt');
      const file2 = await repo.readFile('file2.txt');
      expect(file1).toBe('modified in branch1');
      expect(file2).toBe('modified in main');
    });

    it('should detect conflicts', async () => {
      await repo.writeFile('conflict.txt', 'original');
      await repo.commit({ message: 'Initial' });

      // Branch: modify
      await repo.branch('branch');
      await repo.checkout('branch');
      await repo.writeFile('conflict.txt', 'branch version');
      await repo.commit({ message: 'Branch changes' });

      // Main: modify same file
      await repo.checkout('main');
      await repo.writeFile('conflict.txt', 'main version');
      await repo.commit({ message: 'Main changes' });

      // Merge should detect conflict
      const result = await repo.merge('branch');
      expect(result.success).toBe(false);
      expect(result.conflicts).toBeDefined();
      expect(result.conflicts).toContain('conflict.txt');
    });

    it('should handle already merged branches', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      const result = await repo.merge('main');
      expect(result.success).toBe(true);
      expect(result.message).toContain('Already up to date');
    });

    it('should prevent merge with uncommitted changes', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.branch('feature');
      
      await repo.writeFile('uncommitted.txt', 'uncommitted');

      const result = await repo.merge('feature');
      expect(result.success).toBe(false);
      expect(result.message).toContain('uncommitted changes');
    });
  });

  // ==========================================================================
  // History and Logging
  // ==========================================================================

  describe('History and Logging', () => {
    it('should track commit history', async () => {
      await repo.writeFile('file1.txt', 'v1');
      await repo.commit({ message: 'First commit' });

      await repo.writeFile('file2.txt', 'v2');
      await repo.commit({ message: 'Second commit' });

      await repo.writeFile('file3.txt', 'v3');
      await repo.commit({ message: 'Third commit' });

      const history = await repo.log({ limit: 10 });
      expect(history.length).toBeGreaterThanOrEqual(3);

      const messages = history.map(h => h.metadata.message);
      expect(messages).toContain('Third commit');
      expect(messages).toContain('Second commit');
      expect(messages).toContain('First commit');
    });

    it('should limit history entries', async () => {
      for (let i = 0; i < 5; i++) {
        await repo.writeFile(`file${i}.txt`, `content ${i}`);
        await repo.commit({ message: `Commit ${i}` });
      }

      const history = await repo.log({ limit: 3 });
      expect(history.length).toBeLessThanOrEqual(3);
    });

    it('should include commit metadata', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({
        message: 'Test commit',
        author: 'Test Author',
        customField: 'custom value',
      });

      const history = await repo.log({ limit: 1 });
      expect(history[0].metadata.message).toBe('Test commit');
      expect(history[0].metadata.author).toBe('Test Author');
      expect(history[0].metadata.customField).toBe('custom value');
    });

    it('should support log from specific ref', async () => {
      await repo.writeFile('file.txt', 'v1');
      const commit1 = await repo.commit({ message: 'Commit 1' });

      await repo.writeFile('file.txt', 'v2');
      await repo.commit({ message: 'Commit 2' });

      const history = await repo.log({ ref: commit1 });
      expect(history[0].id).toBe(commit1);
      expect(history.length).toBeLessThan(await repo.log().then(h => h.length));
    });
  });

  // ==========================================================================
  // Diff Operations
  // ==========================================================================

  describe('Diff Operations', () => {
    it('should detect added files', async () => {
      await repo.writeFile('file1.txt', 'content');
      const commit1 = await repo.commit({ message: 'First' });

      await repo.writeFile('file2.txt', 'new content');
      const commit2 = await repo.commit({ message: 'Second' });

      const diffs = await repo.diff(commit1, commit2);
      const added = diffs.filter(d => d.type === 'added');
      expect(added).toHaveLength(1);
      expect(added[0].path).toBe('file2.txt');
    });

    it('should detect modified files', async () => {
      await repo.writeFile('file.txt', 'original');
      const commit1 = await repo.commit({ message: 'First' });

      await repo.writeFile('file.txt', 'modified');
      const commit2 = await repo.commit({ message: 'Second' });

      const diffs = await repo.diff(commit1, commit2);
      const modified = diffs.filter(d => d.type === 'modified');
      expect(modified).toHaveLength(1);
      expect(modified[0].path).toBe('file.txt');
      expect(modified[0].oldContent).toBe('original');
      expect(modified[0].newContent).toBe('modified');
    });

    it('should detect deleted files', async () => {
      await repo.writeFile('temp.txt', 'content');
      const commit1 = await repo.commit({ message: 'First' });

      await repo.deleteFile('temp.txt');
      const commit2 = await repo.commit({ message: 'Second' });

      const diffs = await repo.diff(commit1, commit2);
      const deleted = diffs.filter(d => d.type === 'deleted');
      expect(deleted).toHaveLength(1);
      expect(deleted[0].path).toBe('temp.txt');
    });
  });

  // ==========================================================================
  // Tags
  // ==========================================================================

  describe('Tags', () => {
    it('should create and list tags', async () => {
      await repo.writeFile('file.txt', 'v1');
      await repo.commit({ message: 'Version 1' });
      await repo.tag('v1.0.0');

      await repo.writeFile('file.txt', 'v2');
      await repo.commit({ message: 'Version 2' });
      await repo.tag('v2.0.0');

      const tags = await repo.tags();
      expect(tags).toHaveLength(2);
      
      const tagNames = tags.map(t => t.name);
      expect(tagNames).toContain('v1.0.0');
      expect(tagNames).toContain('v2.0.0');
    });

    it('should read files from tagged commits', async () => {
      await repo.writeFile('file.txt', 'v1 content');
      await repo.commit({ message: 'V1' });
      await repo.tag('v1');

      await repo.writeFile('file.txt', 'v2 content');
      await repo.commit({ message: 'V2' });

      const v1Content = await repo.readFile('file.txt', 'v1');
      expect(v1Content).toBe('v1 content');

      const currentContent = await repo.readFile('file.txt');
      expect(currentContent).toBe('v2 content');
    });

    it('should prevent duplicate tags', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Commit' });
      await repo.tag('release');

      await expect(repo.tag('release')).rejects.toThrow('already exists');
    });

    it('should delete tags', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Commit' });
      await repo.tag('temp-tag');

      await repo.deleteTag('temp-tag');

      const tags = await repo.tags();
      const tagNames = tags.map(t => t.name);
      expect(tagNames).not.toContain('temp-tag');
    });
  });

  // ==========================================================================
  // Status Operations
  // ==========================================================================

  describe('Status Operations', () => {
    it('should show staged files', async () => {
      await repo.writeFile('new.txt', 'content');
      
      const status = repo.status();
      expect(status.get('new.txt')).toBe('added');
    });

    it('should show modified files', async () => {
      await repo.writeFile('file.txt', 'original');
      await repo.commit({ message: 'Initial' });

      await repo.writeFile('file.txt', 'modified');
      
      const status = repo.status();
      expect(status.get('file.txt')).toBe('modified');
    });

    it('should show deleted files', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.deleteFile('file.txt');
      
      const status = repo.status();
      expect(status.get('file.txt')).toBe('deleted');
    });

    it('should clear after commit', async () => {
      await repo.writeFile('file.txt', 'content');
      expect(repo.status().size).toBeGreaterThan(0);

      await repo.commit({ message: 'Commit' });
      expect(repo.status().size).toBe(0);
    });
  });

  // ==========================================================================
  // Error Handling
  // ==========================================================================

  describe('Error Handling', () => {
    it('should reject commit with no changes', async () => {
      await expect(repo.commit({ message: 'Empty' })).rejects.toThrow('No changes');
    });

    it('should reject checkout of non-existent branch', async () => {
      await expect(repo.checkout('non-existent')).rejects.toThrow('not found');
    });

    it('should reject creating duplicate branch', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.branch('feature');
      await expect(repo.branch('feature')).rejects.toThrow('already exists');
    });

    it('should reject merge on detached HEAD', async () => {
      await repo.writeFile('file.txt', 'content');
      const commitId = await repo.commit({ message: 'Initial' });

      await repo.checkout(commitId);

      await repo.branch('feature');
      const result = await repo.merge('feature');
      expect(result.success).toBe(false);
      expect(result.message).toContain('detached');
    });
  });

  // ==========================================================================
  // Complex Workflow: AI-Generated Content
  // ==========================================================================

  describe('Complex Workflow: AI-Generated Content', () => {
    it('should handle typical AI generation workflow', async () => {
      // Initial generation
      await repo.writeFile('shader.glsl', '// Initial shader');
      await repo.writeFile('config.json', '{"version": 1}');
      await repo.commit({
        message: 'Initial shader',
        prompt: 'Create basic shader',
        model: 'gpt-4',
      });

      // Refinement 1
      await repo.writeFile('shader.glsl', '// Shader with effects');
      await repo.commit({
        message: 'Add effects',
        prompt: 'Add sparkle effects',
        model: 'gpt-4',
      });

      // Branch for experimentation
      await repo.branch('experiment-colors');
      await repo.checkout('experiment-colors');
      await repo.writeFile('shader.glsl', '// Shader with colors and effects');
      await repo.commit({
        message: 'Add colors',
        prompt: 'Add rainbow colors',
        model: 'gpt-4',
      });

      // Back to main for different experiment
      await repo.checkout('main');
      await repo.branch('experiment-motion');
      await repo.checkout('experiment-motion');
      await repo.writeFile('shader.glsl', '// Shader with motion and effects');
      await repo.commit({
        message: 'Add motion',
        prompt: 'Add wave motion',
        model: 'gpt-4',
      });

      // Merge successful experiment
      await repo.checkout('main');
      const result = await repo.merge('experiment-colors');
      expect(result.success).toBe(true);

      // Tag for production
      await repo.tag('production-v1');

      // Verify history
      const history = await repo.log({ limit: 10 });
      const prompts = history
        .map(h => h.metadata.prompt)
        .filter(Boolean);
      
      expect(prompts.length).toBeGreaterThan(0);
      expect(prompts).toContain('Create basic shader');
    });
  });
});

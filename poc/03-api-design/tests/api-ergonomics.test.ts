/**
 * API Ergonomics Tests: Focus on developer experience
 */

import { Jigitty, Repository } from '../src/index.js';

describe('API Ergonomics: Developer Experience', () => {
  let repo: Repository;

  beforeEach(async () => {
    repo = await Jigitty.init();
  });

  // ==========================================================================
  // Initialization Ergonomics
  // ==========================================================================

  describe('Initialization', () => {
    it('should have simple init with defaults', async () => {
      const newRepo = await Jigitty.init();
      expect(newRepo).toBeInstanceOf(Repository);
    });

    it('should allow custom default branch', async () => {
      const newRepo = await Jigitty.init({ defaultBranch: 'develop' });
      const branches = await newRepo.branches();
      expect(branches.some(b => b.name === 'develop')).toBe(true);
    });

    it('should be ready to use immediately after init', async () => {
      const newRepo = await Jigitty.init();
      
      // Should be able to write and commit right away
      await newRepo.writeFile('test.txt', 'content');
      const commitId = await newRepo.commit({ message: 'First commit' });
      expect(commitId).toBeTruthy();
    });
  });

  // ==========================================================================
  // API Consistency
  // ==========================================================================

  describe('API Consistency', () => {
    it('should use consistent async/await pattern', async () => {
      // All major operations should be async
      const operations = [
        repo.writeFile('file.txt', 'content'),
        repo.commit({ message: 'Commit' }),
        repo.readFile('file.txt'),
        repo.listFiles(),
        repo.branch('feature'),
        repo.checkout('main'),
        repo.log(),
        repo.tags(),
        repo.branches(),
      ];

      // All should return promises
      operations.forEach(op => {
        expect(op).toBeInstanceOf(Promise);
      });

      await Promise.all(operations.map(op => op.catch(() => {})));
    });

    it('should use consistent naming conventions', () => {
      // Verify method names follow conventions
      const methodNames = Object.getOwnPropertyNames(Repository.prototype);
      
      // Should be camelCase
      methodNames.forEach(name => {
        if (name !== 'constructor') {
          expect(name).toMatch(/^[a-z][a-zA-Z0-9]*$/);
        }
      });
    });

    it('should return consistent types for queries', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Commit' });

      // Arrays for collections
      expect(await repo.listFiles()).toBeInstanceOf(Array);
      expect(await repo.log()).toBeInstanceOf(Array);
      expect(await repo.branches()).toBeInstanceOf(Array);
      expect(await repo.tags()).toBeInstanceOf(Array);

      // Strings for content
      expect(typeof await repo.readFile('file.txt')).toBe('string');
      
      // Make another change before committing
      await repo.writeFile('file2.txt', 'content2');
      expect(typeof await repo.commit({ message: 'Another' })).toBe('string');

      // Objects for complex results
      const mergeResult = await repo.merge('main');
      expect(typeof mergeResult).toBe('object');
      expect('success' in mergeResult).toBe(true);
    });
  });

  // ==========================================================================
  // Type Safety
  // ==========================================================================

  describe('Type Safety', () => {
    it('should have strongly typed options', async () => {
      // CommitOptions should enforce message
      // @ts-expect-error - message is required
      const invalidCommit = async () => await repo.commit({});
      
      await repo.writeFile('file.txt', 'content');
      
      // Valid commit
      const validCommit = await repo.commit({
        message: 'Test',
        author: 'Test Author',
        customField: 'custom',
      });
      expect(validCommit).toBeTruthy();
    });

    it('should return typed log entries', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({
        message: 'Test commit',
        author: 'Test',
      });

      const history = await repo.log({ limit: 1 });
      const entry = history[0];

      // Should have required fields
      expect(entry.id).toBeTruthy();
      expect(entry.treeId).toBeTruthy();
      expect(entry.parentIds).toBeInstanceOf(Array);
      expect(entry.metadata).toBeTruthy();
      expect(entry.metadata.message).toBe('Test commit');
      expect(entry.metadata.author).toBe('Test');
      expect(entry.metadata.timestamp).toBeInstanceOf(Date);
    });

    it('should return typed branch info', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Commit' });
      await repo.branch('feature');

      const branches = await repo.branches();
      const branch = branches[0];

      expect(typeof branch.name).toBe('string');
      expect(typeof branch.commitId).toBe('string');
      expect(typeof branch.current).toBe('boolean');
    });
  });

  // ==========================================================================
  // Error Messages
  // ==========================================================================

  describe('Error Messages', () => {
    it('should provide clear error for no changes', async () => {
      try {
        await repo.commit({ message: 'Empty commit' });
        fail('Should have thrown');
      } catch (error: any) {
        expect(error.message).toContain('No changes');
        expect(error.message).toContain('staged');
      }
    });

    it('should provide clear error for missing ref', async () => {
      try {
        await repo.checkout('non-existent-branch');
        fail('Should have thrown');
      } catch (error: any) {
        expect(error.message).toContain('not found');
        expect(error.message).toContain('non-existent-branch');
      }
    });

    it('should provide clear error for uncommitted changes', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.branch('feature');
      await repo.writeFile('uncommitted.txt', 'uncommitted');

      try {
        await repo.checkout('feature');
        fail('Should have thrown');
      } catch (error: any) {
        expect(error.message).toContain('uncommitted changes');
      }
    });

    it('should provide clear merge conflict message', async () => {
      await repo.writeFile('file.txt', 'original');
      await repo.commit({ message: 'Initial' });

      await repo.branch('branch1');
      await repo.checkout('branch1');
      await repo.writeFile('file.txt', 'branch1 version');
      await repo.commit({ message: 'Branch1' });

      await repo.checkout('main');
      await repo.writeFile('file.txt', 'main version');
      await repo.commit({ message: 'Main' });

      const result = await repo.merge('branch1');
      expect(result.success).toBe(false);
      expect(result.message).toContain('conflict');
      expect(result.conflicts).toBeDefined();
      expect(result.conflicts!.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // Convenience Features
  // ==========================================================================

  describe('Convenience Features', () => {
    it('should auto-stage files on write', async () => {
      // Writing a file should automatically stage it
      await repo.writeFile('file.txt', 'content');
      
      const status = repo.status();
      expect(status.has('file.txt')).toBe(true);
    });

    it('should support commit without explicit staging', async () => {
      // Should be able to write and commit directly
      await repo.writeFile('file.txt', 'content');
      const commitId = await repo.commit({ message: 'Direct commit' });
      
      expect(commitId).toBeTruthy();
      expect(await repo.readFile('file.txt')).toBe('content');
    });

    it('should support reading from any ref', async () => {
      await repo.writeFile('file.txt', 'v1');
      await repo.commit({ message: 'V1' });
      await repo.tag('v1');

      await repo.writeFile('file.txt', 'v2');
      await repo.commit({ message: 'V2' });

      // Read from tag
      expect(await repo.readFile('file.txt', 'v1')).toBe('v1');
      
      // Read from HEAD
      expect(await repo.readFile('file.txt')).toBe('v2');
      expect(await repo.readFile('file.txt', 'HEAD')).toBe('v2');
      
      // Read from branch
      expect(await repo.readFile('file.txt', 'main')).toBe('v2');
    });

    it('should auto-create parent directories', async () => {
      // Should not need to explicitly create directories
      await repo.writeFile('deep/nested/path/file.txt', 'content');
      await repo.commit({ message: 'Nested file' });

      const files = await repo.listFiles();
      expect(files).toContain('deep/nested/path/file.txt');
    });

    it('should support flexible commit metadata', async () => {
      await repo.writeFile('file.txt', 'content');
      
      // Can add any metadata fields
      await repo.commit({
        message: 'Test commit',
        author: 'Author',
        email: 'author@example.com',
        tags: ['feature', 'important'],
        reviewedBy: 'Reviewer',
        customData: { key: 'value' },
      });

      const history = await repo.log({ limit: 1 });
      expect(history[0].metadata.email).toBe('author@example.com');
      expect(history[0].metadata.tags).toEqual(['feature', 'important']);
      expect(history[0].metadata.customData).toEqual({ key: 'value' });
    });
  });

  // ==========================================================================
  // Method Chaining & Fluent API
  // ==========================================================================

  describe('Workflow Fluency', () => {
    it('should support common workflow patterns', async () => {
      // Write multiple files
      await repo.writeFile('file1.txt', 'content1');
      await repo.writeFile('file2.txt', 'content2');
      await repo.writeFile('file3.txt', 'content3');

      // Commit them all at once
      const commitId = await repo.commit({ message: 'Add files' });
      expect(commitId).toBeTruthy();

      // Branch and switch
      await repo.branch('feature');
      await repo.checkout('feature');

      // Make changes
      await repo.writeFile('file1.txt', 'modified');
      await repo.commit({ message: 'Modify file1' });

      // Switch back and merge
      await repo.checkout('main');
      const result = await repo.merge('feature');
      expect(result.success).toBe(true);
    });

    it('should support iterative development', async () => {
      // Multiple iterations
      for (let i = 1; i <= 5; i++) {
        await repo.writeFile('code.ts', `// Version ${i}`);
        await repo.commit({ message: `Iteration ${i}` });
      }

      const history = await repo.log({ limit: 10 });
      expect(history.length).toBeGreaterThanOrEqual(5);
    });

    it('should support exploration and rollback', async () => {
      await repo.writeFile('file.txt', 'good version');
      const goodCommit = await repo.commit({ message: 'Good version' });

      await repo.writeFile('file.txt', 'experimental version');
      await repo.commit({ message: 'Experiment' });

      // Roll back by checking out old commit
      await repo.checkout(goodCommit);
      expect(await repo.readFile('file.txt')).toBe('good version');
    });
  });

  // ==========================================================================
  // Discovery & Debugging
  // ==========================================================================

  describe('Discovery & Debugging', () => {
    it('should provide useful status information', async () => {
      await repo.writeFile('new.txt', 'new');
      await repo.writeFile('modified.txt', 'original');
      await repo.commit({ message: 'Initial' });

      await repo.writeFile('modified.txt', 'changed');
      await repo.deleteFile('new.txt');
      await repo.writeFile('another.txt', 'another');

      const status = repo.status();
      expect(status.get('modified.txt')).toBe('modified');
      expect(status.get('new.txt')).toBe('deleted');
      expect(status.get('another.txt')).toBe('added');
    });

    it('should provide detailed history', async () => {
      await repo.writeFile('file.txt', 'v1');
      await repo.commit({
        message: 'Version 1',
        author: 'Developer 1',
        tags: ['alpha'],
      });

      await repo.writeFile('file.txt', 'v2');
      await repo.commit({
        message: 'Version 2',
        author: 'Developer 2',
        tags: ['beta'],
      });

      const history = await repo.log({ limit: 10 });
      expect(history[0].metadata.message).toBe('Version 2');
      expect(history[1].metadata.message).toBe('Version 1');
      
      // Metadata preserved
      expect(history[0].metadata.tags).toEqual(['beta']);
      expect(history[1].metadata.tags).toEqual(['alpha']);
    });

    it('should provide comprehensive diff information', async () => {
      await repo.writeFile('file1.txt', 'original1');
      await repo.writeFile('file2.txt', 'original2');
      const commit1 = await repo.commit({ message: 'First' });

      await repo.writeFile('file1.txt', 'modified1');
      await repo.deleteFile('file2.txt');
      await repo.writeFile('file3.txt', 'new3');
      const commit2 = await repo.commit({ message: 'Second' });

      const diffs = await repo.diff(commit1, commit2);
      
      expect(diffs.find(d => d.path === 'file1.txt')?.type).toBe('modified');
      expect(diffs.find(d => d.path === 'file2.txt')?.type).toBe('deleted');
      expect(diffs.find(d => d.path === 'file3.txt')?.type).toBe('added');

      // Content available for detailed analysis
      const file1Diff = diffs.find(d => d.path === 'file1.txt');
      expect(file1Diff?.oldContent).toBe('original1');
      expect(file1Diff?.newContent).toBe('modified1');
    });

    it('should list all branches with current indicator', async () => {
      await repo.writeFile('file.txt', 'content');
      await repo.commit({ message: 'Initial' });

      await repo.branch('branch1');
      await repo.branch('branch2');
      await repo.branch('branch3');

      const branches = await repo.branches();
      expect(branches.length).toBe(4);

      const currentBranch = branches.find(b => b.current);
      expect(currentBranch?.name).toBe('main');
    });
  });

  // ==========================================================================
  // Performance Expectations
  // ==========================================================================

  describe('Performance Expectations', () => {
    it('should handle many files efficiently', async () => {
      const fileCount = 100;
      const startTime = Date.now();

      for (let i = 0; i < fileCount; i++) {
        await repo.writeFile(`file${i}.txt`, `content ${i}`);
      }
      await repo.commit({ message: 'Add many files' });

      const duration = Date.now() - startTime;
      
      // Should complete reasonably fast (< 5 seconds for 100 files)
      expect(duration).toBeLessThan(5000);

      const files = await repo.listFiles();
      expect(files.length).toBe(fileCount);
    });

    it('should handle many commits efficiently', async () => {
      const commitCount = 50;
      const startTime = Date.now();

      for (let i = 0; i < commitCount; i++) {
        await repo.writeFile('counter.txt', `${i}`);
        await repo.commit({ message: `Commit ${i}` });
      }

      const duration = Date.now() - startTime;
      
      // Should complete reasonably fast (< 5 seconds for 50 commits)
      expect(duration).toBeLessThan(5000);

      const history = await repo.log({ limit: 100 });
      expect(history.length).toBeGreaterThanOrEqual(commitCount);
    });

    it('should list files quickly', async () => {
      for (let i = 0; i < 50; i++) {
        await repo.writeFile(`file${i}.txt`, `content ${i}`);
      }
      await repo.commit({ message: 'Add files' });

      const startTime = Date.now();
      const files = await repo.listFiles();
      const duration = Date.now() - startTime;

      expect(files.length).toBe(50);
      // Should be very fast (< 100ms)
      expect(duration).toBeLessThan(100);
    });
  });

  // ==========================================================================
  // Real-World Scenarios
  // ==========================================================================

  describe('Real-World Scenarios', () => {
    it('should handle config file evolution', async () => {
      // Initial config
      await repo.writeFile('config.json', JSON.stringify({
        version: 1,
        settings: { debug: false },
      }, null, 2));
      await repo.commit({ message: 'Initial config' });

      // Add new settings
      await repo.writeFile('config.json', JSON.stringify({
        version: 2,
        settings: { debug: false, logging: true },
      }, null, 2));
      await repo.commit({ message: 'Add logging setting' });

      // Branch for experimental settings
      await repo.branch('experiment');
      await repo.checkout('experiment');
      await repo.writeFile('config.json', JSON.stringify({
        version: 2,
        settings: { debug: true, logging: true, experimental: true },
      }, null, 2));
      await repo.commit({ message: 'Experimental settings' });

      // Can easily compare configs
      await repo.checkout('main');
      const mainConfig = await repo.readFile('config.json');
      await repo.checkout('experiment');
      const expConfig = await repo.readFile('config.json');

      expect(mainConfig).not.toBe(expConfig);
      expect(JSON.parse(expConfig!).settings.experimental).toBe(true);
    });

    it('should handle code generation iterations', async () => {
      // Simulate AI code generation workflow
      await repo.writeFile('generated.ts', '// Initial code');
      await repo.commit({
        message: 'Initial generation',
        prompt: 'Create basic function',
        model: 'gpt-4',
      });

      await repo.writeFile('generated.ts', '// Code with types');
      await repo.commit({
        message: 'Add types',
        prompt: 'Add TypeScript types',
        model: 'gpt-4',
      });

      await repo.writeFile('generated.ts', '// Code with types and docs');
      await repo.commit({
        message: 'Add documentation',
        prompt: 'Add JSDoc comments',
        model: 'gpt-4',
      });

      // Track prompt history
      const history = await repo.log({ limit: 10 });
      const prompts = history.map(h => h.metadata.prompt).filter(Boolean);
      
      expect(prompts).toContain('Create basic function');
      expect(prompts).toContain('Add TypeScript types');
      expect(prompts).toContain('Add JSDoc comments');
    });

    it('should handle multi-file projects', async () => {
      // Create a project structure
      await repo.writeFile('src/index.ts', 'export {}');
      await repo.writeFile('src/utils.ts', 'export const util = () => {}');
      await repo.writeFile('tests/index.test.ts', 'test("", () => {})');
      await repo.writeFile('package.json', '{"name": "project"}');
      await repo.writeFile('README.md', '# Project');
      
      await repo.commit({ message: 'Initial project structure' });

      const files = await repo.listFiles();
      expect(files).toContain('src/index.ts');
      expect(files).toContain('src/utils.ts');
      expect(files).toContain('tests/index.test.ts');
      expect(files).toContain('package.json');
      expect(files).toContain('README.md');
    });
  });
});

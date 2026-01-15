/**
 * Line-Based Merge Strategy Tests
 * 
 * Tests for line-by-line text merging using diff3 algorithm.
 */

import { describe, test, expect } from '@jest/globals';
import { LineBasedMergeStrategy } from '../../../src/merge/line-based.js';
import { ConflictType } from '../../../src/merge/types.js';

describe('LineBasedMergeStrategy', () => {
  let strategy: LineBasedMergeStrategy;

  beforeEach(() => {
    strategy = new LineBasedMergeStrategy();
  });

  describe('Metadata', () => {
    test('should have correct name', () => {
      expect(strategy.name).toBe('line-based');
    });

    test('should have description', () => {
      expect(strategy.description).toBeTruthy();
      expect(typeof strategy.description).toBe('string');
    });
  });

  describe('canHandle()', () => {
    test('should handle any text file (fallback strategy)', () => {
      expect(strategy.canHandle('file.txt', 'content')).toBe(true);
      expect(strategy.canHandle('README.md', 'content')).toBe(true);
      expect(strategy.canHandle('code.js', 'content')).toBe(true);
      expect(strategy.canHandle('data.json', 'content')).toBe(true);
    });

    test('should handle files with any extension', () => {
      expect(strategy.canHandle('file.xyz', 'content')).toBe(true);
      expect(strategy.canHandle('noextension', 'content')).toBe(true);
    });
  });

  describe('Trivial Merges', () => {
    test('should succeed when both sides are identical', () => {
      const result = strategy.merge('base', 'same', 'same', 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('same');
      expect(result.conflicts).toBeUndefined();
    });

    test('should accept theirs when ours unchanged', () => {
      const result = strategy.merge('base', 'base', 'modified', 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('modified');
    });

    test('should accept ours when theirs unchanged', () => {
      const result = strategy.merge('base', 'modified', 'base', 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('modified');
    });

    test('should handle null values (identical)', () => {
      const result = strategy.merge(null, null, null, 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('');
    });
  });

  describe('Deletion Conflicts', () => {
    test('should detect DELETE_MODIFY conflict', () => {
      const result = strategy.merge('base', null, 'modified', 'file.txt');
      
      expect(result.success).toBe(false);
      expect(result.conflicts).toHaveLength(1);
      
      const conflict = result.conflicts?.[0]!;
      expect(conflict.type).toBe(ConflictType.DELETE_MODIFY);
      expect(conflict.base).toBe('base');
      expect(conflict.ours).toBeNull();
      expect(conflict.theirs).toBe('modified');
    });

    test('should detect MODIFY_DELETE conflict', () => {
      const result = strategy.merge('base', 'modified', null, 'file.txt');
      
      expect(result.success).toBe(false);
      expect(result.conflicts).toHaveLength(1);
      
      const conflict = result.conflicts?.[0]!;
      expect(conflict.type).toBe(ConflictType.MODIFY_DELETE);
      expect(conflict.base).toBe('base');
      expect(conflict.ours).toBe('modified');
      expect(conflict.theirs).toBeNull();
    });

    test('should succeed when both delete', () => {
      const result = strategy.merge('base', null, null, 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('');
    });
  });

  describe('Addition Conflicts', () => {
    test('should detect ADD_ADD conflict with different content', () => {
      const result = strategy.merge(null, 'added-ours', 'added-theirs', 'file.txt');
      
      expect(result.success).toBe(false);
      expect(result.conflicts).toHaveLength(1);
      
      const conflict = result.conflicts?.[0]!;
      expect(conflict.type).toBe(ConflictType.ADD_ADD);
      expect(conflict.base).toBeNull();
      expect(conflict.ours).toBe('added-ours');
      expect(conflict.theirs).toBe('added-theirs');
    });

    test('should succeed when both add same content', () => {
      const result = strategy.merge(null, 'same', 'same', 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('same');
    });
  });

  describe('Non-Conflicting Line Changes', () => {
    test('should merge changes in different parts', () => {
      const base = 'line1\nline2\nline3';
      const ours = 'line1-modified\nline2\nline3';
      const theirs = 'line1\nline2\nline3-modified';
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('line1-modified\nline2\nline3-modified');
    });

    test('should merge additions in different parts', () => {
      const base = 'line1\nline3';
      const ours = 'line1\nline2-ours\nline3';
      const theirs = 'line1\nline3\nline4-theirs';
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toContain('line2-ours');
      expect(result.content).toContain('line4-theirs');
    });

    test('should handle empty lines', () => {
      const base = 'line1\n\nline3';
      const ours = 'line1-modified\n\nline3';
      const theirs = 'line1\n\nline3-modified';
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(true);
    });
  });

  describe('Conflicting Line Changes', () => {
    test('should detect conflict when same line modified', () => {
      const base = 'line1\nline2\nline3';
      const ours = 'line1\nline2-ours\nline3';
      const theirs = 'line1\nline2-theirs\nline3';
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(false);
      expect(result.conflicts).toBeDefined();
      expect(result.conflicts!.length).toBeGreaterThan(0);
      expect(result.conflicts?.[0]?.type).toBe(ConflictType.MODIFY_MODIFY);
    });

    test('should detect multiple conflicts', () => {
      const base = 'line1\nline2\nline3\nline4';
      const ours = 'line1-ours\nline2\nline3-ours\nline4';
      const theirs = 'line1-theirs\nline2\nline3-theirs\nline4';
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(false);
      expect(result.conflicts!.length).toBeGreaterThan(0);
    });

    test('should include path in conflicts', () => {
      const result = strategy.merge('base', 'ours', 'theirs', 'path/to/file.txt');
      
      expect(result.success).toBe(false);
      const conflict = result.conflicts?.[0]!;
      expect(conflict.path).toBe('path/to/file.txt');
      expect(conflict.strategy).toBe('line-based');
    });
  });

  describe('Edge Cases', () => {
    test('should handle single-line files', () => {
      const result = strategy.merge('base', 'ours', 'base', 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('ours');
    });

    test('should handle very long lines', () => {
      const longLine = 'x'.repeat(10000);
      const result = strategy.merge(longLine, longLine, longLine, 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe(longLine);
    });

    test('should handle many lines (100+)', () => {
      const base = Array(100).fill('line').join('\n');
      const result = strategy.merge(base, base, base, 'file.txt');
      
      expect(result.success).toBe(true);
    });

    test('should handle Windows line endings', () => {
      const base = 'line1\r\nline2\r\nline3';
      const ours = 'line1-modified\r\nline2\r\nline3';
      const theirs = 'line1\r\nline2\r\nline3-modified';
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(true);
    });

    test('should handle mixed line endings', () => {
      const base = 'line1\nline2\r\nline3';
      const result = strategy.merge(base, base, base, 'file.txt');
      
      expect(result.success).toBe(true);
    });

    test('should merge convergent edits (both changed to same value)', () => {
      const base = 'line1\nline2\nline3';
      const ours = 'line1\nline2-changed\nline3';
      const theirs = 'line1\nline2-changed\nline3'; // Same change
      
      const result = strategy.merge(base, ours, theirs, 'file.txt');
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('line1\nline2-changed\nline3');
    });
  });
});

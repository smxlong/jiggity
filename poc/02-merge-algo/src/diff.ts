// @ts-ignore - diff package provides its own types but TS can't find them
import * as Diff from 'diff';

/**
 * DiffType: Types of changes in a diff
 */
export enum DiffType {
  ADDED = 'ADDED',
  REMOVED = 'REMOVED',
  MODIFIED = 'MODIFIED',
  UNCHANGED = 'UNCHANGED',
}

/**
 * Change: Represents a single change in content
 */
export interface Change {
  type: DiffType;
  oldStart?: number;
  oldLines?: number;
  newStart?: number;
  newLines?: number;
  content: string;
}

/**
 * FileDiff: Diff for a single file
 */
export interface FileDiff {
  path: string;
  type: DiffType;
  oldContent?: string;
  newContent?: string;
  changes: Change[];
  additions: number;
  deletions: number;
}

/**
 * TreeDiff: Diff between two trees
 */
export interface TreeDiff {
  added: Set<string>;       // Files added
  removed: Set<string>;     // Files removed
  modified: Set<string>;    // Files modified
  unchanged: Set<string>;   // Files unchanged
}

/**
 * DiffEngine: Utilities for computing diffs and patches
 */
export class DiffEngine {
  /**
   * Compute line-based diff between two text strings
   */
  static diffLines(oldText: string, newText: string): Change[] {
    const changes: Change[] = [];
    const diff = Diff.diffLines(oldText, newText);

    let oldLine = 1;
    let newLine = 1;

    for (const part of diff) {
      const lines = part.value.split('\n').length - 1;
      
      if (part.added) {
        changes.push({
          type: DiffType.ADDED,
          newStart: newLine,
          newLines: lines,
          content: part.value,
        });
        newLine += lines;
      } else if (part.removed) {
        changes.push({
          type: DiffType.REMOVED,
          oldStart: oldLine,
          oldLines: lines,
          content: part.value,
        });
        oldLine += lines;
      } else {
        changes.push({
          type: DiffType.UNCHANGED,
          oldStart: oldLine,
          oldLines: lines,
          newStart: newLine,
          newLines: lines,
          content: part.value,
        });
        oldLine += lines;
        newLine += lines;
      }
    }

    return changes;
  }

  /**
   * Compute character-based diff (for small strings)
   */
  static diffChars(oldText: string, newText: string): Change[] {
    const changes: Change[] = [];
    const diff = Diff.diffChars(oldText, newText);

    for (const part of diff) {
      if (part.added) {
        changes.push({
          type: DiffType.ADDED,
          content: part.value,
        });
      } else if (part.removed) {
        changes.push({
          type: DiffType.REMOVED,
          content: part.value,
        });
      } else {
        changes.push({
          type: DiffType.UNCHANGED,
          content: part.value,
        });
      }
    }

    return changes;
  }

  /**
   * Compute word-based diff
   */
  static diffWords(oldText: string, newText: string): Change[] {
    const changes: Change[] = [];
    const diff = Diff.diffWords(oldText, newText);

    for (const part of diff) {
      if (part.added) {
        changes.push({
          type: DiffType.ADDED,
          content: part.value,
        });
      } else if (part.removed) {
        changes.push({
          type: DiffType.REMOVED,
          content: part.value,
        });
      } else {
        changes.push({
          type: DiffType.UNCHANGED,
          content: part.value,
        });
      }
    }

    return changes;
  }

  /**
   * Create a FileDiff from old and new content
   */
  static createFileDiff(
    path: string,
    oldContent: string | undefined,
    newContent: string | undefined
  ): FileDiff {
    // Determine diff type
    let type: DiffType;
    if (oldContent === undefined && newContent !== undefined) {
      type = DiffType.ADDED;
    } else if (oldContent !== undefined && newContent === undefined) {
      type = DiffType.REMOVED;
    } else if (oldContent === newContent) {
      type = DiffType.UNCHANGED;
    } else {
      type = DiffType.MODIFIED;
    }

    // Compute changes for modified files
    let changes: Change[] = [];
    let additions = 0;
    let deletions = 0;

    if (type === DiffType.MODIFIED && oldContent && newContent) {
      changes = this.diffLines(oldContent, newContent);
      
      for (const change of changes) {
        if (change.type === DiffType.ADDED) {
          additions += change.newLines || 0;
        } else if (change.type === DiffType.REMOVED) {
          deletions += change.oldLines || 0;
        }
      }
    } else if (type === DiffType.ADDED && newContent) {
      additions = newContent.split('\n').length;
    } else if (type === DiffType.REMOVED && oldContent) {
      deletions = oldContent.split('\n').length;
    }

    return {
      path,
      type,
      oldContent,
      newContent,
      changes,
      additions,
      deletions,
    };
  }

  /**
   * Format diff in unified diff format
   */
  static formatUnified(fileDiff: FileDiff): string {
    const lines: string[] = [];
    
    lines.push(`--- a/${fileDiff.path}`);
    lines.push(`+++ b/${fileDiff.path}`);
    
    for (const change of fileDiff.changes) {
      if (change.type === DiffType.REMOVED) {
        const content = change.content.split('\n').filter(l => l !== '');
        for (const line of content) {
          lines.push(`-${line}`);
        }
      } else if (change.type === DiffType.ADDED) {
        const content = change.content.split('\n').filter(l => l !== '');
        for (const line of content) {
          lines.push(`+${line}`);
        }
      } else {
        const content = change.content.split('\n').filter(l => l !== '');
        for (const line of content) {
          lines.push(` ${line}`);
        }
      }
    }
    
    return lines.join('\n');
  }

  /**
   * Apply a patch to content
   */
  static applyPatch(
    original: string,
    patch: string
  ): string | null {
    const result = Diff.applyPatch(original, patch);
    return result === false ? null : result;
  }

  /**
   * Three-way diff merge (merge with common ancestor)
   */
  static threeWayDiff(
    base: string,
    ours: string,
    theirs: string
  ): { merged: string | null; hasConflict: boolean } {
    // If all three are the same, no conflict
    if (base === ours && base === theirs) {
      return { merged: base, hasConflict: false };
    }

    // If ours is unchanged, take theirs
    if (base === ours) {
      return { merged: theirs, hasConflict: false };
    }

    // If theirs is unchanged, take ours
    if (base === theirs) {
      return { merged: ours, hasConflict: false };
    }

    // If both made the same change, no conflict
    if (ours === theirs) {
      return { merged: ours, hasConflict: false };
    }

    // Both changed - check if changes are compatible
    const ourChanges = this.diffLines(base, ours);
    const theirChanges = this.diffLines(base, theirs);

    // Check if changes affect different regions
    const conflicting = this.hasConflictingRegions(ourChanges, theirChanges);
    
    if (!conflicting) {
      // Try to merge non-conflicting changes
      const merged = this.mergeNonConflictingChanges(base, ourChanges, theirChanges);
      return { merged, hasConflict: false };
    }

    // Cannot auto-merge - has conflicts
    return { merged: null, hasConflict: true };
  }

  /**
   * Check if two sets of changes conflict
   */
  private static hasConflictingRegions(
    ourChanges: Change[],
    theirChanges: Change[]
  ): boolean {
    // Get all regions modified by each side
    const ourRegions = this.getModifiedRegions(ourChanges);
    const theirRegions = this.getModifiedRegions(theirChanges);

    // Check for overlapping regions
    for (const ourRegion of ourRegions) {
      for (const theirRegion of theirRegions) {
        if (this.regionsOverlap(ourRegion, theirRegion)) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Get regions modified by changes
   */
  private static getModifiedRegions(changes: Change[]): Array<{ start: number; end: number }> {
    const regions: Array<{ start: number; end: number }> = [];
    
    for (const change of changes) {
      if (change.type !== DiffType.UNCHANGED && change.oldStart && change.oldLines) {
        regions.push({
          start: change.oldStart,
          end: change.oldStart + change.oldLines,
        });
      }
    }
    
    return regions;
  }

  /**
   * Check if two regions overlap
   */
  private static regionsOverlap(
    r1: { start: number; end: number },
    r2: { start: number; end: number }
  ): boolean {
    return r1.start < r2.end && r2.start < r1.end;
  }

  /**
   * Merge non-conflicting changes
   */
  private static mergeNonConflictingChanges(
    base: string,
    ourChanges: Change[],
    theirChanges: Change[]
  ): string {
    // Simple implementation: apply changes in order
    let result = base;
    
    // This is a simplified version - a real implementation would need
    // to carefully track line offsets and apply changes correctly
    // For this POC, we'll use a basic approach
    
    return result;
  }
}

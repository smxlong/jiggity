import { Conflict, ConflictType } from '../conflicts.js';

/**
 * MergeStrategy: Interface for different merge strategies
 */
export interface MergeStrategy {
  name: string;
  canHandle(path: string, contentType: string): boolean;
  merge(
    path: string,
    base: string | undefined,
    ours: string,
    theirs: string
  ): MergeStrategyResult;
}

/**
 * MergeStrategyResult: Result of applying a merge strategy
 */
export interface MergeStrategyResult {
  success: boolean;
  merged?: string;
  conflict?: Conflict;
}

/**
 * TextMergeStrategy: Line-based text merging
 */
export class TextMergeStrategy implements MergeStrategy {
  name = 'text-merge';

  canHandle(path: string, contentType: string): boolean {
    return contentType === 'text' || path.endsWith('.txt') || path.endsWith('.md');
  }

  merge(
    path: string,
    base: string | undefined,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    // If no base, cannot do three-way merge
    if (base === undefined) {
      return this.twoWayMerge(path, ours, theirs);
    }

    // Three-way merge
    return this.threeWayMerge(path, base, ours, theirs);
  }

  private twoWayMerge(path: string, ours: string, theirs: string): MergeStrategyResult {
    // If identical, no conflict
    if (ours === theirs) {
      return { success: true, merged: ours };
    }

    // Cannot auto-merge without base
    return {
      success: false,
      conflict: new Conflict(
        ConflictType.ADD_ADD,
        path,
        ours,
        theirs,
        undefined,
        'Both sides added different content'
      ),
    };
  }

  private threeWayMerge(
    path: string,
    base: string,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    // Fast paths
    if (ours === theirs) {
      return { success: true, merged: ours };
    }
    
    if (ours === base) {
      return { success: true, merged: theirs };
    }
    
    if (theirs === base) {
      return { success: true, merged: ours };
    }

    // Line-based merge
    const result = this.mergeLines(base, ours, theirs);
    
    if (result.success) {
      return { success: true, merged: result.merged };
    }

    // Conflict - return with markers
    return {
      success: false,
      conflict: Conflict.createTextConflict(path, base, ours, theirs),
    };
  }

  private mergeLines(
    base: string,
    ours: string,
    theirs: string
  ): { success: boolean; merged?: string } {
    const baseLines = base.split('\n');
    const ourLines = ours.split('\n');
    const theirLines = theirs.split('\n');

    // Simple line-by-line merge
    const result: string[] = [];
    let hasConflict = false;

    const maxLines = Math.max(baseLines.length, ourLines.length, theirLines.length);

    for (let i = 0; i < maxLines; i++) {
      const baseLine = baseLines[i];
      const ourLine = ourLines[i];
      const theirLine = theirLines[i];

      // All same or undefined
      if (baseLine === ourLine && baseLine === theirLine) {
        if (baseLine !== undefined) {
          result.push(baseLine);
        }
        continue;
      }

      // Ours unchanged, take theirs
      if (baseLine === ourLine) {
        if (theirLine !== undefined) {
          result.push(theirLine);
        }
        continue;
      }

      // Theirs unchanged, take ours
      if (baseLine === theirLine) {
        if (ourLine !== undefined) {
          result.push(ourLine);
        }
        continue;
      }

      // Both changed same way
      if (ourLine === theirLine) {
        if (ourLine !== undefined) {
          result.push(ourLine);
        }
        continue;
      }

      // Conflict!
      hasConflict = true;
      break;
    }

    if (hasConflict) {
      return { success: false };
    }

    return { success: true, merged: result.join('\n') };
  }
}

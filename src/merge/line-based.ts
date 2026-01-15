/**
 * Line-Based Merge Strategy
 * 
 * Line-by-line text merging using diff3 algorithm.
 * This is the fallback strategy that handles all text files.
 */

import { MergeStrategy } from './strategy.js';
import { MergeResult, ConflictType, MergeConflict, mergeSuccess, mergeConflict } from './types.js';

/**
 * Line-based text merging (similar to Git's default).
 * Uses simplified diff3 algorithm for three-way merge.
 */
export class LineBasedMergeStrategy implements MergeStrategy {
  readonly name = 'line-based';
  readonly description = 'Line-by-line text merging using diff3 algorithm';

  canHandle(_path: string, _content: string): boolean {
    // Handle all text files as fallback
    return true;
  }

  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult {
    // Trivial case: both sides identical
    if (ours === theirs) {
      return mergeSuccess(ours ?? '');
    }

    // Trivial case: ours unchanged
    if (base === ours) {
      return mergeSuccess(theirs ?? '');
    }

    // Trivial case: theirs unchanged
    if (base === theirs) {
      return mergeSuccess(ours ?? '');
    }

    // Deletion conflicts
    if (ours === null && theirs !== null && theirs !== base) {
      return mergeConflict([{
        path,
        type: ConflictType.DELETE_MODIFY,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }

    if (theirs === null && ours !== null && ours !== base) {
      return mergeConflict([{
        path,
        type: ConflictType.MODIFY_DELETE,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }

    // Addition conflict (both added different content)
    if (base === null && ours !== null && theirs !== null) {
      return mergeConflict([{
        path,
        type: ConflictType.ADD_ADD,
        base,
        ours,
        theirs,
        strategy: this.name,
      }]);
    }

    // Both modified - perform line-based merge
    if (ours !== null && theirs !== null && base !== null) {
      return this.threeWayLineMerge(base, ours, theirs, path);
    }

    // Fallback: conflict
    return mergeConflict([{
      path,
      type: ConflictType.MODIFY_MODIFY,
      base,
      ours,
      theirs,
      strategy: this.name,
    }]);
  }

  /**
   * Perform three-way line-based merge.
   * Uses a simplified diff3 approach: compare base→ours and base→theirs.
   */
  private threeWayLineMerge(
    base: string,
    ours: string,
    theirs: string,
    path: string
  ): MergeResult {
    // Split into lines (handle different line endings)
    const baseLines = this.splitLines(base);
    const ourLines = this.splitLines(ours);
    const theirLines = this.splitLines(theirs);

    // Simple algorithm: check each line position and merge
    const result: string[] = [];
    const conflicts: MergeConflict[] = [];

    let baseIdx = 0;
    let ourIdx = 0;
    let theirIdx = 0;

    while (baseIdx < baseLines.length || ourIdx < ourLines.length || theirIdx < theirLines.length) {
      const baseLine = (baseLines[baseIdx] ?? null);
      const ourLine = (ourLines[ourIdx] ?? null);
      const theirLine = (theirLines[theirIdx] ?? null);

      // All three at same position and match
      if (baseLine !== null && baseLine === ourLine && ourLine === theirLine) {
        result.push(baseLine);
        baseIdx++;
        ourIdx++;
        theirIdx++;
        continue;
      }

      // Ours unchanged from base, theirs changed
      if (baseLine !== null && baseLine === ourLine && theirLine !== null && baseLine !== theirLine) {
        result.push(theirLine);
        baseIdx++;
        ourIdx++;
        theirIdx++;
        continue;
      }

      // Theirs unchanged from base, ours changed
      if (baseLine !== null && baseLine === theirLine && ourLine !== null && baseLine !== ourLine) {
        result.push(ourLine);
        baseIdx++;
        ourIdx++;
        theirIdx++;
        continue;
      }

      // Both changed to same value (convergent edit)
      if (baseLine !== null && ourLine !== null && theirLine !== null &&
          baseLine !== ourLine && ourLine === theirLine) {
        result.push(ourLine);
        baseIdx++;
        ourIdx++;
        theirIdx++;
        continue;
      }

      // Both changed differently (conflict)
      if (baseLine !== null && ourLine !== null && theirLine !== null &&
          baseLine !== ourLine && baseLine !== theirLine && ourLine !== theirLine) {
        conflicts.push({
          path,
          type: ConflictType.MODIFY_MODIFY,
          base: baseLine,
          ours: ourLine,
          theirs: theirLine,
          strategy: this.name,
        });
        // Include ours in result for now
        result.push(ourLine);
        baseIdx++;
        ourIdx++;
        theirIdx++;
        continue;
      }

      // One side added line(s) - need to find alignment
      // If base is exhausted, remaining lines are additions
      if (baseLine === null) {
        if (ourLine !== null) {
          result.push(ourLine);
          ourIdx++;
        }
        if (theirLine !== null) {
          result.push(theirLine);
          theirIdx++;
        }
        continue;
      }

      // Try to find baseLine in ours or theirs to re-align
      let foundInOurs = -1;
      let foundInTheirs = -1;

      for (let i = ourIdx; i < Math.min(ourIdx + 5, ourLines.length); i++) {
        if (ourLines[i] === baseLine) {
          foundInOurs = i;
          break;
        }
      }

      for (let i = theirIdx; i < Math.min(theirIdx + 5, theirLines.length); i++) {
        if (theirLines[i] === baseLine) {
          foundInTheirs = i;
          break;
        }
      }

      // Add lines until we find the base line again
      if (foundInOurs > ourIdx) {
        for (let i = ourIdx; i < foundInOurs; i++) {
          result.push(ourLines[i]!);
        }
        ourIdx = foundInOurs;
      }

      if (foundInTheirs > theirIdx) {
        for (let i = theirIdx; i < foundInTheirs; i++) {
          result.push(theirLines[i]!);
        }
        theirIdx = foundInTheirs;
      }

      // If we couldn't find alignment, just advance all pointers
      if (foundInOurs === -1 && foundInTheirs === -1) {
        if (ourLine !== null) {
          result.push(ourLine);
          ourIdx++;
        }
        if (theirLine !== null) {
          result.push(theirLine);
          theirIdx++;
        }
        baseIdx++;
      }
    }

    if (conflicts.length > 0) {
      return mergeConflict(conflicts);
    }

    return mergeSuccess(result.join('\n'));
  }

  /**
   * Split text into lines, handling different line ending styles.
   */
  private splitLines(text: string): string[] {
    // Normalize line endings to \n, then split
    return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  }
}

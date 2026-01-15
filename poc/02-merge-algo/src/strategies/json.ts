import { Conflict, ConflictType } from '../conflicts.js';
import { MergeStrategy, MergeStrategyResult } from './text.js';

/**
 * JSONMergeStrategy: Field-level JSON object merging
 */
export class JSONMergeStrategy implements MergeStrategy {
  name = 'json-merge';

  canHandle(path: string, contentType: string): boolean {
    return contentType === 'json' || path.endsWith('.json');
  }

  merge(
    path: string,
    base: string | undefined,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    try {
      const oursObj = JSON.parse(ours);
      const theirsObj = JSON.parse(theirs);
      const baseObj = base ? JSON.parse(base) : undefined;

      const result = this.mergeObjects(path, baseObj, oursObj, theirsObj);
      
      if (result.success && result.merged) {
        return {
          success: true,
          merged: JSON.stringify(result.merged, null, 2),
        };
      }

      return result;
    } catch (error) {
      // Invalid JSON - fall back to text merge
      return {
        success: false,
        conflict: new Conflict(
          ConflictType.CONTENT_CONFLICT,
          path,
          ours,
          theirs,
          base,
          'Invalid JSON - cannot parse'
        ),
      };
    }
  }

  private mergeObjects(
    path: string,
    base: any,
    ours: any,
    theirs: any
  ): MergeStrategyResult {
    // Fast paths
    if (JSON.stringify(ours) === JSON.stringify(theirs)) {
      return { success: true, merged: ours };
    }

    if (base !== undefined && JSON.stringify(ours) === JSON.stringify(base)) {
      return { success: true, merged: theirs };
    }

    if (base !== undefined && JSON.stringify(theirs) === JSON.stringify(base)) {
      return { success: true, merged: ours };
    }

    // Type mismatch
    if (typeof ours !== typeof theirs) {
      return {
        success: false,
        conflict: new Conflict(
          ConflictType.TYPE_CONFLICT,
          path,
          ours,
          theirs,
          base,
          `Type mismatch: ${typeof ours} vs ${typeof theirs}`
        ),
      };
    }

    // Array merging
    if (Array.isArray(ours) && Array.isArray(theirs)) {
      return this.mergeArrays(path, base, ours, theirs);
    }

    // Object merging (field-level)
    if (typeof ours === 'object' && ours !== null && typeof theirs === 'object' && theirs !== null) {
      return this.mergeObjectFields(path, base, ours, theirs);
    }

    // Primitive conflict
    return {
      success: false,
      conflict: new Conflict(
        ConflictType.MODIFY_MODIFY,
        path,
        ours,
        theirs,
        base,
        'Both sides modified primitive value'
      ),
    };
  }

  private mergeObjectFields(
    path: string,
    base: any,
    ours: any,
    theirs: any
  ): MergeStrategyResult {
    const merged: any = {};
    const conflicts: Conflict[] = [];

    // Get all keys from all versions
    const allKeys = new Set([
      ...Object.keys(base || {}),
      ...Object.keys(ours),
      ...Object.keys(theirs),
    ]);

    for (const key of allKeys) {
      const fieldPath = `${path}.${key}`;
      const baseVal = base?.[key];
      const ourVal = ours[key];
      const theirVal = theirs[key];

      // Key exists in all three
      if (key in ours && key in theirs) {
        const fieldResult = this.mergeObjects(fieldPath, baseVal, ourVal, theirVal);
        
        if (fieldResult.success) {
          merged[key] = fieldResult.merged;
        } else if (fieldResult.conflict) {
          conflicts.push(fieldResult.conflict);
          // Include both versions in merged result for inspection
          merged[key] = { __conflict: true, ours: ourVal, theirs: theirVal };
        }
      }
      // Added in ours only
      else if (key in ours && !(key in theirs)) {
        // If it was in base and theirs deleted it, that's a conflict
        if (base && key in base) {
          conflicts.push(new Conflict(
            ConflictType.DELETE_MODIFY,
            fieldPath,
            ourVal,
            undefined,
            baseVal,
            'Ours modified, theirs deleted'
          ));
        } else {
          // New in ours, safe to add
          merged[key] = ourVal;
        }
      }
      // Added in theirs only
      else if (!(key in ours) && key in theirs) {
        // If it was in base and ours deleted it, that's a conflict
        if (base && key in base) {
          conflicts.push(new Conflict(
            ConflictType.DELETE_MODIFY,
            fieldPath,
            undefined,
            theirVal,
            baseVal,
            'Theirs modified, ours deleted'
          ));
        } else {
          // New in theirs, safe to add
          merged[key] = theirVal;
        }
      }
    }

    if (conflicts.length > 0) {
      return {
        success: false,
        conflict: conflicts[0], // Return first conflict
      };
    }

    return { success: true, merged };
  }

  private mergeArrays(
    path: string,
    base: any,
    ours: any[],
    theirs: any[]
  ): MergeStrategyResult {
    // Simple array merging strategies:
    
    // 1. If arrays are identical, use either
    if (JSON.stringify(ours) === JSON.stringify(theirs)) {
      return { success: true, merged: JSON.stringify(ours, null, 2) };
    }

    // 2. If ours is unchanged from base, use theirs
    if (base && JSON.stringify(ours) === JSON.stringify(base)) {
      return { success: true, merged: JSON.stringify(theirs, null, 2) };
    }

    // 3. If theirs is unchanged from base, use ours
    if (base && JSON.stringify(theirs) === JSON.stringify(base)) {
      return { success: true, merged: JSON.stringify(ours, null, 2) };
    }

    // 4. If one side only added elements (append), merge them
    if (base && Array.isArray(base)) {
      const ourAdded = ours.slice(base.length);
      const theirAdded = theirs.slice(base.length);
      
      // Check if base portion is unchanged
      const baseStr = JSON.stringify(base);
      const ourBase = JSON.stringify(ours.slice(0, base.length));
      const theirBase = JSON.stringify(theirs.slice(0, base.length));
      
      if (ourBase === baseStr && theirBase === baseStr) {
        // Both only appended - merge appends
        return { success: true, merged: JSON.stringify([...base, ...ourAdded, ...theirAdded], null, 2) };
      }
    }

    // Cannot auto-merge arrays with conflicting changes
    return {
      success: false,
      conflict: new Conflict(
        ConflictType.CONTENT_CONFLICT,
        path,
        ours,
        theirs,
        base,
        'Arrays modified in conflicting ways'
      ),
    };
  }
}

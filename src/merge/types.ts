/**
 * Merge Engine Types
 * 
 * Core types for three-way merging and conflict resolution.
 */

/**
 * Types of merge conflicts that can occur.
 */
export enum ConflictType {
  /** Both sides modified the same content differently */
  MODIFY_MODIFY = 'MODIFY_MODIFY',
  
  /** One side deleted while other side modified */
  DELETE_MODIFY = 'DELETE_MODIFY',
  
  /** One side modified while other side deleted */
  MODIFY_DELETE = 'MODIFY_DELETE',
  
  /** Both sides added different content */
  ADD_ADD = 'ADD_ADD',
  
  /** One side added while other deleted (rare) */
  ADD_DELETE = 'ADD_DELETE',
}

/**
 * Represents a merge conflict that requires manual resolution.
 */
export interface MergeConflict {
  /** Path to the conflicting item (file path or JSON field path) */
  readonly path: string;
  
  /** Type of conflict */
  readonly type: ConflictType;
  
  /** Content in common ancestor (null if newly added) */
  readonly base: string | null;
  
  /** Content in our branch (null if deleted) */
  readonly ours: string | null;
  
  /** Content in their branch (null if deleted) */
  readonly theirs: string | null;
  
  /** Name of strategy that detected the conflict */
  readonly strategy: string;
}

/**
 * Result of a merge operation.
 */
export interface MergeResult {
  /** Whether merge was successful without conflicts */
  readonly success: boolean;
  
  /** Merged content if successful */
  readonly content?: string;
  
  /** Conflicts if unsuccessful */
  readonly conflicts?: ReadonlyArray<MergeConflict>;
}

/**
 * Creates a successful merge result.
 */
export function mergeSuccess(content: string): MergeResult {
  return Object.freeze({
    success: true,
    content,
  });
}

/**
 * Creates a conflicted merge result.
 */
export function mergeConflict(conflicts: MergeConflict[]): MergeResult {
  return Object.freeze({
    success: false,
    conflicts: Object.freeze([...conflicts]),
  });
}

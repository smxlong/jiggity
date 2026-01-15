/**
 * Conflict Types: Different kinds of merge conflicts
 */
export enum ConflictType {
  // Both sides modified the same content
  MODIFY_MODIFY = 'MODIFY_MODIFY',
  
  // One side deleted, other modified
  DELETE_MODIFY = 'DELETE_MODIFY',
  
  // Both sides added different content at same location
  ADD_ADD = 'ADD_ADD',
  
  // Both sides renamed to different names
  RENAME_RENAME = 'RENAME_RENAME',
  
  // Content changed in incompatible ways
  CONTENT_CONFLICT = 'CONTENT_CONFLICT',
  
  // Tree structure conflict (file vs directory)
  TYPE_CONFLICT = 'TYPE_CONFLICT',
}

/**
 * ConflictMarker: Represents a conflict region in merged content
 */
export interface ConflictMarker {
  type: ConflictType;
  base?: string;      // Common ancestor content
  ours: string;       // Current branch content
  theirs: string;     // Merging branch content
  startLine?: number; // For text conflicts
  endLine?: number;
}

/**
 * Conflict: Represents a merge conflict at any level
 */
export class Conflict {
  readonly type: ConflictType;
  readonly path: string;
  readonly base?: any;
  readonly ours: any;
  readonly theirs: any;
  readonly description: string;
  markers?: ConflictMarker[];  // Not readonly so we can set it

  constructor(
    type: ConflictType,
    path: string,
    ours: any,
    theirs: any,
    base?: any,
    description?: string
  ) {
    this.type = type;
    this.path = path;
    this.ours = ours;
    this.theirs = theirs;
    this.base = base;
    this.description = description || this.generateDescription();
  }

  private generateDescription(): string {
    switch (this.type) {
      case ConflictType.MODIFY_MODIFY:
        return `Both branches modified ${this.path}`;
      case ConflictType.DELETE_MODIFY:
        return `One branch deleted ${this.path}, other modified it`;
      case ConflictType.ADD_ADD:
        return `Both branches added different content at ${this.path}`;
      case ConflictType.RENAME_RENAME:
        return `Both branches renamed ${this.path} differently`;
      case ConflictType.TYPE_CONFLICT:
        return `Type mismatch at ${this.path} (file vs directory)`;
      default:
        return `Conflict at ${this.path}`;
    }
  }

  /**
   * Create conflict markers for text content
   */
  static createTextConflict(
    path: string,
    base: string | undefined,
    ours: string,
    theirs: string
  ): Conflict {
    const conflict = new Conflict(
      ConflictType.CONTENT_CONFLICT,
      path,
      ours,
      theirs,
      base
    );
    
    // Add markers for visualization
    conflict.markers = [{
      type: ConflictType.CONTENT_CONFLICT,
      base,
      ours,
      theirs,
    }];
    
    return conflict;
  }

  /**
   * Format conflict with Git-style markers
   */
  formatWithMarkers(): string {
    if (!this.markers || this.markers.length === 0) {
      return `<<<<<<< OURS\n${this.ours}\n=======\n${this.theirs}\n>>>>>>> THEIRS`;
    }

    const marker = this.markers[0];
    let result = `<<<<<<< OURS (current branch)\n${marker.ours}\n`;
    
    if (marker.base !== undefined) {
      result += `||||||| BASE (common ancestor)\n${marker.base}\n`;
    }
    
    result += `=======\n${marker.theirs}\n>>>>>>> THEIRS (merging branch)`;
    
    return result;
  }

  /**
   * Check if this is a trivial conflict (can be auto-resolved)
   */
  isTrivial(): boolean {
    // If one side equals base, take the other side
    if (this.base !== undefined) {
      if (this.ours === this.base && this.theirs !== this.base) {
        return true;
      }
      if (this.theirs === this.base && this.ours !== this.base) {
        return true;
      }
    }
    
    // If both sides made identical changes
    if (this.ours === this.theirs) {
      return true;
    }
    
    return false;
  }

  /**
   * Auto-resolve if possible
   */
  autoResolve(): string | null {
    if (!this.isTrivial()) {
      return null;
    }

    // Both made same change
    if (this.ours === this.theirs) {
      return this.ours;
    }

    // One side unchanged from base
    if (this.base !== undefined) {
      if (this.ours === this.base) {
        return this.theirs;
      }
      if (this.theirs === this.base) {
        return this.ours;
      }
    }

    return null;
  }
}

/**
 * MergeResult: Result of a merge operation
 */
export class MergeResult {
  readonly success: boolean;
  readonly treeId?: string;
  readonly conflicts: Conflict[];
  readonly stats: MergeStats;

  constructor(
    success: boolean,
    conflicts: Conflict[] = [],
    treeId?: string,
    stats?: MergeStats
  ) {
    this.success = success;
    this.conflicts = conflicts;
    this.treeId = treeId;
    this.stats = stats || {
      filesChanged: 0,
      additions: 0,
      deletions: 0,
      conflicts: conflicts.length,
    };
  }

  hasConflicts(): boolean {
    return this.conflicts.length > 0;
  }

  canAutoResolve(): boolean {
    return this.conflicts.every(c => c.isTrivial());
  }

  getConflictPaths(): string[] {
    return this.conflicts.map(c => c.path);
  }
}

/**
 * MergeStats: Statistics about a merge operation
 */
export interface MergeStats {
  filesChanged: number;
  additions: number;
  deletions: number;
  conflicts: number;
  autoResolved?: number;
  manualResolutionRequired?: number;
}

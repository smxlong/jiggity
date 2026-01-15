import { Blob, Tree, TreeEntry, Commit } from './primitives.js';
import { Conflict, ConflictType, MergeResult, MergeStats } from './conflicts.js';
import { TextMergeStrategy } from './strategies/text.js';
import { JSONMergeStrategy } from './strategies/json.js';
import { CodeMergeStrategy } from './strategies/code.js';
import { MergeStrategy } from './strategies/text.js';

/**
 * Repository: Simple storage for objects
 */
export class Repository {
  private blobs = new Map<string, Blob>();
  private trees = new Map<string, Tree>();
  private commits = new Map<string, Commit>();

  storeBlob(blob: Blob): void {
    this.blobs.set(blob.id, blob);
  }

  storeTree(tree: Tree): void {
    this.trees.set(tree.id, tree);
  }

  storeCommit(commit: Commit): void {
    this.commits.set(commit.id, commit);
  }

  getBlob(id: string): Blob | undefined {
    return this.blobs.get(id);
  }

  getTree(id: string): Tree | undefined {
    return this.trees.get(id);
  }

  getCommit(id: string): Commit | undefined {
    return this.commits.get(id);
  }
}

/**
 * MergeEngine: Core three-way merge implementation
 */
export class MergeEngine {
  private strategies: MergeStrategy[] = [];

  constructor(private repo: Repository) {
    // Register default strategies
    this.registerStrategy(new TextMergeStrategy());
    this.registerStrategy(new JSONMergeStrategy());
    this.registerStrategy(new CodeMergeStrategy());
  }

  registerStrategy(strategy: MergeStrategy): void {
    this.strategies.push(strategy);
  }

  /**
   * Merge two commits with a common ancestor
   */
  mergeCommits(
    baseCommitId: string,
    oursCommitId: string,
    theirsCommitId: string
  ): MergeResult {
    const baseCommit = this.repo.getCommit(baseCommitId);
    const oursCommit = this.repo.getCommit(oursCommitId);
    const theirsCommit = this.repo.getCommit(theirsCommitId);

    if (!baseCommit || !oursCommit || !theirsCommit) {
      throw new Error('Commit not found');
    }

    // Merge trees
    return this.mergeTrees(
      baseCommit.treeId,
      oursCommit.treeId,
      theirsCommit.treeId
    );
  }

  /**
   * Merge two trees with a common ancestor tree
   */
  mergeTrees(
    baseTreeId: string,
    oursTreeId: string,
    theirsTreeId: string,
    path: string = ''
  ): MergeResult {
    const baseTree = this.repo.getTree(baseTreeId);
    const oursTree = this.repo.getTree(oursTreeId);
    const theirsTree = this.repo.getTree(theirsTreeId);

    if (!baseTree || !oursTree || !theirsTree) {
      throw new Error('Tree not found');
    }

    // Fast-forward check
    if (oursTreeId === theirsTreeId) {
      return new MergeResult(true, [], oursTreeId);
    }

    if (oursTreeId === baseTreeId) {
      return new MergeResult(true, [], theirsTreeId);
    }

    if (theirsTreeId === baseTreeId) {
      return new MergeResult(true, [], oursTreeId);
    }

    // Collect all entries
    const allNames = new Set([
      ...baseTree.getEntryNames(),
      ...oursTree.getEntryNames(),
      ...theirsTree.getEntryNames(),
    ]);

    const mergedEntries: TreeEntry[] = [];
    const conflicts: Conflict[] = [];
    let filesChanged = 0;
    let additions = 0;
    let deletions = 0;

    for (const name of allNames) {
      const fullPath = path ? `${path}/${name}` : name;
      const baseEntry = baseTree.getEntry(name);
      const oursEntry = oursTree.getEntry(name);
      const theirsEntry = theirsTree.getEntry(name);

      // Entry exists in all three
      if (baseEntry && oursEntry && theirsEntry) {
        const result = this.mergeEntry(
          fullPath,
          baseEntry,
          oursEntry,
          theirsEntry
        );

        if (result.entry) {
          mergedEntries.push(result.entry);
          if (result.changed) {
            filesChanged++;
          }
        }
        
        if (result.conflicts) {
          conflicts.push(...result.conflicts);
        }
      }
      // Deleted in ours, exists in theirs
      else if (baseEntry && !oursEntry && theirsEntry) {
        // Check if theirs modified it
        if (baseEntry.id !== theirsEntry.id) {
          // Delete-modify conflict
          conflicts.push(new Conflict(
            ConflictType.DELETE_MODIFY,
            fullPath,
            undefined,
            theirsEntry,
            baseEntry,
            'Deleted in ours, modified in theirs'
          ));
        } else {
          // Both deleted or ours deleted unchanged file
          deletions++;
        }
      }
      // Deleted in theirs, exists in ours
      else if (baseEntry && oursEntry && !theirsEntry) {
        // Check if ours modified it
        if (baseEntry.id !== oursEntry.id) {
          // Delete-modify conflict
          conflicts.push(new Conflict(
            ConflictType.DELETE_MODIFY,
            fullPath,
            oursEntry,
            undefined,
            baseEntry,
            'Modified in ours, deleted in theirs'
          ));
        } else {
          // Both deleted or theirs deleted unchanged file
          deletions++;
        }
      }
      // Added in both
      else if (!baseEntry && oursEntry && theirsEntry) {
        if (oursEntry.id === theirsEntry.id) {
          // Same addition
          mergedEntries.push(oursEntry);
          additions++;
        } else {
          // Different additions - conflict
          const result = this.mergeEntry(fullPath, undefined, oursEntry, theirsEntry);
          if (result.entry) {
            mergedEntries.push(result.entry);
          }
          if (result.conflicts) {
            conflicts.push(...result.conflicts);
          }
        }
      }
      // Added in ours only
      else if (!baseEntry && oursEntry && !theirsEntry) {
        mergedEntries.push(oursEntry);
        additions++;
      }
      // Added in theirs only
      else if (!baseEntry && !oursEntry && theirsEntry) {
        mergedEntries.push(theirsEntry);
        additions++;
      }
    }

    // Create merged tree
    let mergedTreeId: string | undefined;
    if (conflicts.length === 0) {
      const mergedTree = new Tree(mergedEntries);
      this.repo.storeTree(mergedTree);
      mergedTreeId = mergedTree.id;
    }

    const stats: MergeStats = {
      filesChanged,
      additions,
      deletions,
      conflicts: conflicts.length,
    };

    return new MergeResult(
      conflicts.length === 0,
      conflicts,
      mergedTreeId,
      stats
    );
  }

  /**
   * Merge a single tree entry
   */
  private mergeEntry(
    path: string,
    baseEntry: TreeEntry | undefined,
    oursEntry: TreeEntry,
    theirsEntry: TreeEntry
  ): { entry?: TreeEntry; conflicts?: Conflict[]; changed: boolean } {
    // Type conflict: one is blob, other is tree
    if (oursEntry.type !== theirsEntry.type) {
      return {
        conflicts: [new Conflict(
          ConflictType.TYPE_CONFLICT,
          path,
          oursEntry,
          theirsEntry,
          baseEntry,
          'One side is file, other is directory'
        )],
        changed: true,
      };
    }

    // Both are trees - recurse
    if (oursEntry.type === 'tree' && theirsEntry.type === 'tree') {
      const baseTreeId = baseEntry?.type === 'tree' ? baseEntry.id : oursEntry.id;
      const result = this.mergeTrees(baseTreeId, oursEntry.id, theirsEntry.id, path);
      
      if (result.success && result.treeId) {
        return {
          entry: { name: oursEntry.name, id: result.treeId, type: 'tree' },
          changed: true,
        };
      }
      
      return {
        conflicts: result.conflicts,
        changed: true,
      };
    }

    // Both are blobs - merge content
    return this.mergeBlobs(path, baseEntry, oursEntry, theirsEntry);
  }

  /**
   * Merge blob content
   */
  private mergeBlobs(
    path: string,
    baseEntry: TreeEntry | undefined,
    oursEntry: TreeEntry,
    theirsEntry: TreeEntry
  ): { entry?: TreeEntry; conflicts?: Conflict[]; changed: boolean } {
    const oursBlob = this.repo.getBlob(oursEntry.id);
    const theirsBlob = this.repo.getBlob(theirsEntry.id);
    const baseBlob = baseEntry ? this.repo.getBlob(baseEntry.id) : undefined;

    if (!oursBlob || !theirsBlob) {
      throw new Error('Blob not found');
    }

    // Fast paths
    if (oursEntry.id === theirsEntry.id) {
      return { entry: oursEntry, changed: false };
    }

    if (baseEntry && oursEntry.id === baseEntry.id) {
      return { entry: theirsEntry, changed: true };
    }

    if (baseEntry && theirsEntry.id === baseEntry.id) {
      return { entry: oursEntry, changed: true };
    }

    // Get content
    const oursContent = oursBlob.asString();
    const theirsContent = theirsBlob.asString();
    const baseContent = baseBlob?.asString();

    // Find appropriate strategy
    const strategy = this.findStrategy(path);
    const result = strategy.merge(path, baseContent, oursContent, theirsContent);

    if (result.success && result.merged) {
      // Create merged blob
      const mergedBlob = new Blob(result.merged);
      this.repo.storeBlob(mergedBlob);
      
      return {
        entry: { name: oursEntry.name, id: mergedBlob.id, type: 'blob' },
        changed: true,
      };
    }

    // Conflict
    return {
      conflicts: result.conflict ? [result.conflict] : [],
      changed: true,
    };
  }

  /**
   * Find appropriate merge strategy for a path
   */
  private findStrategy(path: string): MergeStrategy {
    // Determine content type from extension
    let contentType = 'text';
    
    if (path.endsWith('.json')) {
      contentType = 'json';
    } else if (this.isCodeFile(path)) {
      contentType = 'code';
    }

    // Find matching strategy
    for (const strategy of this.strategies) {
      if (strategy.canHandle(path, contentType)) {
        return strategy;
      }
    }

    // Default to text strategy
    return this.strategies[0];
  }

  private isCodeFile(path: string): boolean {
    const codeExtensions = [
      '.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.cpp', '.c', '.h',
      '.go', '.rs', '.rb', '.php', '.glsl', '.hlsl', '.shader',
    ];
    return codeExtensions.some(ext => path.endsWith(ext));
  }

  /**
   * Find common ancestor between two commits (simplified)
   */
  findCommonAncestor(commit1Id: string, commit2Id: string): string | null {
    const commit1 = this.repo.getCommit(commit1Id);
    const commit2 = this.repo.getCommit(commit2Id);

    if (!commit1 || !commit2) {
      return null;
    }

    // Simple case: one is parent of the other
    if (commit1.parentIds.includes(commit2Id)) {
      return commit2Id;
    }
    
    if (commit2.parentIds.includes(commit1Id)) {
      return commit1Id;
    }

    // Get all ancestors of commit1
    const ancestors1 = this.getAllAncestors(commit1Id);
    
    // Find first common ancestor
    const ancestors2 = this.getAllAncestors(commit2Id);
    
    for (const ancestor of ancestors2) {
      if (ancestors1.has(ancestor)) {
        return ancestor;
      }
    }

    return null;
  }

  private getAllAncestors(commitId: string): Set<string> {
    const ancestors = new Set<string>();
    const queue = [commitId];
    
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (ancestors.has(current)) {
        continue;
      }
      
      ancestors.add(current);
      const commit = this.repo.getCommit(current);
      
      if (commit) {
        queue.push(...commit.parentIds);
      }
    }
    
    return ancestors;
  }
}

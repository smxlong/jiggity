import { Blob } from './blob.js';
import { Tree, TreeEntry } from './tree.js';
import { Commit } from './commit.js';
import { StorageBackend } from './storage/backend.js';

/**
 * Repository: High-level interface for managing objects
 * - Stores and retrieves blobs, trees, and commits
 * - Handles serialization/deserialization
 * - Content deduplication via content addressing
 */
export class Repository {
  private storage: StorageBackend;

  constructor(storage: StorageBackend) {
    this.storage = storage;
  }

  // ============================================================================
  // Blob Operations
  // ============================================================================

  /**
   * Store a blob in the repository
   */
  async putBlob(blob: Blob): Promise<string> {
    await this.storage.put(blob.id, blob.serialize());
    return blob.id;
  }

  /**
   * Retrieve a blob by ID
   */
  async getBlob(id: string): Promise<Blob | null> {
    const data = await this.storage.get(id);
    if (!data) return null;
    
    try {
      return Blob.deserialize(data);
    } catch (error) {
      throw new Error(`Failed to deserialize blob ${id}: ${error}`);
    }
  }

  /**
   * Create and store a blob from content
   */
  async createBlob(content: Buffer | string): Promise<Blob> {
    const blob = new Blob(content);
    await this.putBlob(blob);
    return blob;
  }

  // ============================================================================
  // Tree Operations
  // ============================================================================

  /**
   * Store a tree in the repository
   */
  async putTree(tree: Tree): Promise<string> {
    await this.storage.put(tree.id, tree.serialize());
    return tree.id;
  }

  /**
   * Retrieve a tree by ID
   */
  async getTree(id: string): Promise<Tree | null> {
    const data = await this.storage.get(id);
    if (!data) return null;
    
    try {
      return Tree.deserialize(data);
    } catch (error) {
      throw new Error(`Failed to deserialize tree ${id}: ${error}`);
    }
  }

  /**
   * Create and store a tree from entries
   */
  async createTree(entries: TreeEntry[]): Promise<Tree> {
    const tree = new Tree(entries);
    await this.putTree(tree);
    return tree;
  }

  /**
   * Validate that all entries in a tree exist in storage
   */
  async validateTree(tree: Tree): Promise<boolean> {
    for (const entry of tree.entries.values()) {
      const exists = await this.storage.has(entry.id);
      if (!exists) {
        return false;
      }
    }
    return true;
  }

  // ============================================================================
  // Commit Operations
  // ============================================================================

  /**
   * Store a commit in the repository
   */
  async putCommit(commit: Commit): Promise<string> {
    await this.storage.put(commit.id, commit.serialize());
    return commit.id;
  }

  /**
   * Retrieve a commit by ID
   */
  async getCommit(id: string): Promise<Commit | null> {
    const data = await this.storage.get(id);
    if (!data) return null;
    
    try {
      return Commit.deserialize(data);
    } catch (error) {
      throw new Error(`Failed to deserialize commit ${id}: ${error}`);
    }
  }

  /**
   * Create and store a commit
   */
  async createCommit(
    treeId: string,
    message: string,
    parentIds: string[] = [],
    metadata: Record<string, any> = {}
  ): Promise<Commit> {
    // Validate tree exists
    const tree = await this.getTree(treeId);
    if (!tree) {
      throw new Error(`Tree ${treeId} not found`);
    }

    // Validate parent commits exist
    for (const parentId of parentIds) {
      const parent = await this.getCommit(parentId);
      if (!parent) {
        throw new Error(`Parent commit ${parentId} not found`);
      }
    }

    const commit = new Commit(treeId, message, parentIds, metadata);
    await this.putCommit(commit);
    return commit;
  }

  // ============================================================================
  // Retrieval and Inspection
  // ============================================================================

  /**
   * Check if an object exists in storage
   */
  async has(id: string): Promise<boolean> {
    return this.storage.has(id);
  }

  /**
   * Get commit history starting from a commit
   */
  async getHistory(commitId: string, limit?: number): Promise<Commit[]> {
    const history: Commit[] = [];
    const visited = new Set<string>();
    const queue: string[] = [commitId];

    while (queue.length > 0 && (!limit || history.length < limit)) {
      const id = queue.shift()!;
      
      if (visited.has(id)) continue;
      visited.add(id);

      const commit = await this.getCommit(id);
      if (!commit) {
        throw new Error(`Commit ${id} not found`);
      }

      history.push(commit);

      // Add parents to queue (breadth-first traversal)
      for (const parentId of commit.parentIds) {
        if (!visited.has(parentId)) {
          queue.push(parentId);
        }
      }
    }

    return history;
  }

  /**
   * Walk a tree recursively and get all blob/tree IDs
   */
  async walkTree(treeId: string): Promise<{ blobs: string[]; trees: string[] }> {
    const blobs = new Set<string>();
    const trees = new Set<string>();
    const visited = new Set<string>();

    const walk = async (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);

      const tree = await this.getTree(id);
      if (!tree) {
        throw new Error(`Tree ${id} not found`);
      }

      trees.add(id);

      for (const entry of tree.entries.values()) {
        if (entry.type === 'blob') {
          blobs.add(entry.id);
        } else if (entry.type === 'tree') {
          await walk(entry.id);
        }
      }
    };

    await walk(treeId);

    return {
      blobs: Array.from(blobs),
      trees: Array.from(trees),
    };
  }

  /**
   * Get all objects referenced by a commit (tree and all descendants)
   */
  async getCommitObjects(commitId: string): Promise<{
    commit: Commit;
    blobs: string[];
    trees: string[];
  }> {
    const commit = await this.getCommit(commitId);
    if (!commit) {
      throw new Error(`Commit ${commitId} not found`);
    }

    const { blobs, trees } = await this.walkTree(commit.treeId);

    return { commit, blobs, trees };
  }

  // ============================================================================
  // Statistics and Debugging
  // ============================================================================

  /**
   * Get repository statistics
   */
  async getStats(): Promise<{
    totalObjects: number;
    commits: number;
    trees: number;
    blobs: number;
  }> {
    const ids = await this.storage.list();
    let commits = 0;
    let trees = 0;
    let blobs = 0;

    for (const id of ids) {
      const data = await this.storage.get(id);
      if (!data) continue;

      try {
        const obj = JSON.parse(data);
        if (obj.type === 'commit') commits++;
        else if (obj.type === 'tree') trees++;
        else if (obj.type === 'blob') blobs++;
      } catch {
        // Skip malformed objects
      }
    }

    return {
      totalObjects: ids.length,
      commits,
      trees,
      blobs,
    };
  }

  /**
   * Clear all storage (dangerous!)
   */
  async clear(): Promise<void> {
    await this.storage.clear();
  }
}

import { Blob, Tree, Commit, CommitMetadata, StorageBackend, MemoryStorage } from './primitives.js';
import { RefManager } from './refs.js';
import { WorkingDirectory, FileStatus } from './working-directory.js';

/**
 * Repository options
 */
export interface RepositoryOptions {
  storage?: StorageBackend;
  defaultBranch?: string;
}

/**
 * Commit options
 */
export interface CommitOptions {
  message: string;
  author?: string;
  [key: string]: any;
}

/**
 * Log entry
 */
export interface LogEntry {
  id: string;
  treeId: string;
  parentIds: string[];
  metadata: CommitMetadata;
}

/**
 * Log options
 */
export interface LogOptions {
  limit?: number;
  ref?: string;
}

/**
 * Diff entry
 */
export interface DiffEntry {
  path: string;
  type: 'added' | 'modified' | 'deleted';
  oldContent?: string;
  newContent?: string;
}

/**
 * Merge options
 */
export interface MergeOptions {
  message?: string;
  author?: string;
  strategy?: 'ours' | 'theirs' | 'auto';
}

/**
 * Merge result
 */
export interface MergeResult {
  success: boolean;
  commitId?: string;
  conflicts?: string[];
  message?: string;
}

/**
 * Repository: High-level API for version control
 */
export class Repository {
  private storage: StorageBackend;
  private refs: RefManager;
  private workingDir: WorkingDirectory;
  private defaultBranch: string;

  private constructor(storage: StorageBackend, defaultBranch: string) {
    this.storage = storage;
    this.refs = new RefManager(storage);
    this.workingDir = new WorkingDirectory();
    this.defaultBranch = defaultBranch;
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize a new repository
   */
  static async init(options: RepositoryOptions = {}): Promise<Repository> {
    const storage = options.storage || new MemoryStorage();
    const defaultBranch = options.defaultBranch || 'main';
    
    const repo = new Repository(storage, defaultBranch);
    
    // Create initial commit on default branch
    const emptyTree = new Tree([]);
    await repo.putTree(emptyTree);
    
    const initialCommit = new Commit(emptyTree.id, [], {
      message: 'Initial commit',
      author: 'system',
    });
    await repo.putCommit(initialCommit);
    
    // Set up default branch and HEAD
    await repo.refs.createBranch(defaultBranch, initialCommit.id);
    await repo.refs.setHEADToBranch(defaultBranch);
    
    // Load initial tree into working directory
    await repo.workingDir.loadTree(emptyTree, (id) => repo.getBlob(id), (id) => repo.getTree(id));
    
    return repo;
  }

  /**
   * Open an existing repository
   */
  static async open(storage: StorageBackend): Promise<Repository> {
    const repo = new Repository(storage, 'main');
    
    // Load HEAD tree into working directory
    const headCommitId = await repo.refs.getHEADCommit();
    if (headCommitId) {
      const commit = await repo.getCommit(headCommitId);
      if (commit) {
        const tree = await repo.getTree(commit.treeId);
        await repo.workingDir.loadTree(tree, (id) => repo.getBlob(id), (id) => repo.getTree(id));
      }
    }
    
    return repo;
  }

  // ============================================================================
  // File Operations
  // ============================================================================

  /**
   * Write a file to the working directory (staged automatically)
   */
  async writeFile(path: string, content: string | Buffer): Promise<void> {
    this.workingDir.stageFile(path, content);
  }

  /**
   * Read a file from the current working tree
   */
  async readFile(path: string, ref?: string): Promise<string | null> {
    const commitId = ref ? await this.refs.resolveRef(ref) : await this.refs.getHEADCommit();
    if (!commitId) return null;

    const commit = await this.getCommit(commitId);
    if (!commit) return null;

    const tree = await this.getTree(commit.treeId);
    if (!tree) return null;

    const blobId = await this.findFileInTree(tree, path);
    if (!blobId) return null;

    const blob = await this.getBlob(blobId);
    return blob ? blob.toString() : null;
  }

  /**
   * Delete a file from the working directory
   */
  async deleteFile(path: string): Promise<void> {
    this.workingDir.stageDelete(path);
  }

  /**
   * List all files in the current tree
   */
  async listFiles(ref?: string): Promise<string[]> {
    const commitId = ref ? await this.refs.resolveRef(ref) : await this.refs.getHEADCommit();
    if (!commitId) return [];

    const commit = await this.getCommit(commitId);
    if (!commit) return [];

    const tree = await this.getTree(commit.treeId);
    if (!tree) return [];

    return await this.listFilesInTree(tree);
  }

  private async listFilesInTree(tree: Tree, prefix: string = ''): Promise<string[]> {
    const files: string[] = [];

    for (const entry of tree.list()) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      
      if (entry.type === 'blob') {
        files.push(path);
      } else if (entry.type === 'tree') {
        const subtree = await this.getTree(entry.id);
        if (subtree) {
          const subfiles = await this.listFilesInTree(subtree, path);
          files.push(...subfiles);
        }
      }
    }

    return files;
  }

  private async findFileInTree(tree: Tree, path: string): Promise<string | null> {
    const parts = path.split('/');
    let currentTree = tree;

    for (let i = 0; i < parts.length - 1; i++) {
      const entry = currentTree.get(parts[i]);
      if (!entry || entry.type !== 'tree') return null;
      
      const subtree = await this.getTree(entry.id);
      if (!subtree) return null;
      currentTree = subtree;
    }

    const entry = currentTree.get(parts[parts.length - 1]);
    return entry?.type === 'blob' ? entry.id : null;
  }

  // ============================================================================
  // Commit Operations
  // ============================================================================

  /**
   * Create a commit with staged changes
   */
  async commit(options: CommitOptions): Promise<string> {
    if (!this.workingDir.hasStaged()) {
      throw new Error('No changes staged for commit');
    }

    // Build tree from staged changes
    const tree = await this.workingDir.buildTree(
      (id) => this.getBlob(id),
      (blob) => this.putBlob(blob),
      (tree) => this.putTree(tree)
    );

    // Store the root tree
    await this.putTree(tree);

    // Get parent commit
    const parentId = await this.refs.getHEADCommit();
    const parentIds = parentId ? [parentId] : [];

    // Create commit
    const commit = new Commit(tree.id, parentIds, options);
    await this.putCommit(commit);

    // Update branch ref
    const currentBranch = await this.refs.getCurrentBranch();
    if (currentBranch) {
      await this.refs.createBranch(currentBranch, commit.id);
    } else {
      // Detached HEAD - update HEAD directly
      await this.refs.setHEADToCommit(commit.id);
    }

    // Clear staged changes and reload working directory
    this.workingDir.unstageAll();
    await this.workingDir.loadTree(tree, (id) => this.getBlob(id), (id) => this.getTree(id));

    return commit.id;
  }

  /**
   * Get commit history
   */
  async log(options: LogOptions = {}): Promise<LogEntry[]> {
    const { limit = 50, ref = 'HEAD' } = options;
    
    const startCommitId = await this.refs.resolveRef(ref);
    if (!startCommitId) return [];

    const history: LogEntry[] = [];
    const visited = new Set<string>();
    const queue = [startCommitId];

    while (queue.length > 0 && history.length < limit) {
      const commitId = queue.shift()!;
      
      if (visited.has(commitId)) continue;
      visited.add(commitId);

      const commit = await this.getCommit(commitId);
      if (!commit) continue;

      history.push({
        id: commit.id,
        treeId: commit.treeId,
        parentIds: commit.parentIds,
        metadata: commit.metadata,
      });

      queue.push(...commit.parentIds);
    }

    return history;
  }

  // ============================================================================
  // Branch Operations
  // ============================================================================

  /**
   * Create a new branch
   */
  async branch(name: string, ref?: string): Promise<void> {
    if (await this.refs.hasBranch(name)) {
      throw new Error(`Branch '${name}' already exists`);
    }

    const commitId = ref 
      ? await this.refs.resolveRef(ref)
      : await this.refs.getHEADCommit();

    if (!commitId) {
      throw new Error('Cannot create branch: no commit to point to');
    }

    await this.refs.createBranch(name, commitId);
  }

  /**
   * Switch to a branch or commit
   */
  async checkout(ref: string): Promise<void> {
    const commitId = await this.refs.resolveRef(ref);
    if (!commitId) {
      throw new Error(`Reference '${ref}' not found`);
    }

    // Check for uncommitted changes
    if (this.workingDir.hasStaged()) {
      throw new Error('Cannot checkout: you have uncommitted changes');
    }

    // Load the target commit's tree
    const commit = await this.getCommit(commitId);
    if (!commit) {
      throw new Error(`Commit '${commitId}' not found`);
    }

    const tree = await this.getTree(commit.treeId);
    if (!tree) {
      throw new Error(`Tree '${commit.treeId}' not found`);
    }

    // Update HEAD
    if (await this.refs.hasBranch(ref)) {
      await this.refs.setHEADToBranch(ref);
    } else {
      await this.refs.setHEADToCommit(commitId);
    }

    // Update working directory
    await this.workingDir.loadTree(tree, (id) => this.getBlob(id), (id) => this.getTree(id));
  }

  /**
   * List all branches
   */
  async branches(): Promise<Array<{ name: string; commitId: string; current: boolean }>> {
    const branches = await this.refs.listBranches();
    const currentBranch = await this.refs.getCurrentBranch();

    return branches.map(b => ({
      ...b,
      current: b.name === currentBranch,
    }));
  }

  /**
   * Delete a branch
   */
  async deleteBranch(name: string): Promise<void> {
    const currentBranch = await this.refs.getCurrentBranch();
    if (currentBranch === name) {
      throw new Error(`Cannot delete current branch '${name}'`);
    }

    await this.refs.deleteBranch(name);
  }

  // ============================================================================
  // Merge Operations
  // ============================================================================

  /**
   * Merge another branch into current branch
   */
  async merge(branchName: string, options: MergeOptions = {}): Promise<MergeResult> {
    const currentBranch = await this.refs.getCurrentBranch();
    if (!currentBranch) {
      return {
        success: false,
        message: 'Cannot merge: HEAD is detached',
      };
    }

    if (this.workingDir.hasStaged()) {
      return {
        success: false,
        message: 'Cannot merge: you have uncommitted changes',
      };
    }

    const currentCommitId = await this.refs.getHEADCommit();
    const branchCommitId = await this.refs.resolveRef(branchName);

    if (!currentCommitId || !branchCommitId) {
      return {
        success: false,
        message: 'Cannot resolve branch references',
      };
    }

    // Check if already merged
    if (currentCommitId === branchCommitId) {
      return {
        success: true,
        message: 'Already up to date',
      };
    }

    // Fast-forward merge check
    const isAncestor = await this.isAncestor(branchCommitId, currentCommitId);
    if (isAncestor) {
      return {
        success: true,
        message: 'Already up to date',
      };
    }

    // Check if can fast-forward
    const canFastForward = await this.isAncestor(currentCommitId, branchCommitId);
    if (canFastForward) {
      // Fast-forward merge
      await this.refs.createBranch(currentBranch, branchCommitId);
      const commit = await this.getCommit(branchCommitId);
      if (commit) {
        const tree = await this.getTree(commit.treeId);
        await this.workingDir.loadTree(tree, (id) => this.getBlob(id), (id) => this.getTree(id));
      }
      return {
        success: true,
        commitId: branchCommitId,
        message: 'Fast-forward merge',
      };
    }

    // Three-way merge
    const baseCommitId = await this.findCommonAncestor(currentCommitId, branchCommitId);
    if (!baseCommitId) {
      return {
        success: false,
        message: 'No common ancestor found',
      };
    }

    // Perform simple auto-merge
    const mergeResult = await this.performAutoMerge(baseCommitId, currentCommitId, branchCommitId);
    
    if (!mergeResult.success) {
      return mergeResult;
    }

    // Create merge commit
    const mergeMessage = options.message || `Merge branch '${branchName}' into ${currentBranch}`;
    const mergeCommitId = await this.commit({
      message: mergeMessage,
      author: options.author,
    });

    return {
      success: true,
      commitId: mergeCommitId,
      message: 'Merge successful',
    };
  }

  private async performAutoMerge(
    baseId: string,
    oursId: string,
    theirsId: string
  ): Promise<MergeResult> {
    const baseCommit = await this.getCommit(baseId);
    const oursCommit = await this.getCommit(oursId);
    const theirsCommit = await this.getCommit(theirsId);

    if (!baseCommit || !oursCommit || !theirsCommit) {
      return { success: false, message: 'Cannot load commits' };
    }

    // Get all files from all three versions
    const baseFiles = await this.getTreeFiles(baseCommit.treeId);
    const oursFiles = await this.getTreeFiles(oursCommit.treeId);
    const theirsFiles = await this.getTreeFiles(theirsCommit.treeId);

    const allPaths = new Set([
      ...baseFiles.keys(),
      ...oursFiles.keys(),
      ...theirsFiles.keys(),
    ]);

    const conflicts: string[] = [];

    for (const path of allPaths) {
      const baseContent = baseFiles.get(path);
      const oursContent = oursFiles.get(path);
      const theirsContent = theirsFiles.get(path);

      // File exists in all three
      if (baseContent && oursContent && theirsContent) {
        if (oursContent === theirsContent) {
          // No conflict - both made same change
          this.workingDir.stageFile(path, oursContent);
        } else if (oursContent === baseContent) {
          // We didn't change it, they did
          this.workingDir.stageFile(path, theirsContent);
        } else if (theirsContent === baseContent) {
          // They didn't change it, we did
          this.workingDir.stageFile(path, oursContent);
        } else {
          // Both changed - conflict
          conflicts.push(path);
          // Use ours by default
          this.workingDir.stageFile(path, oursContent);
        }
      }
      // File added in ours and theirs
      else if (!baseContent && oursContent && theirsContent) {
        if (oursContent === theirsContent) {
          this.workingDir.stageFile(path, oursContent);
        } else {
          conflicts.push(path);
          this.workingDir.stageFile(path, oursContent);
        }
      }
      // File deleted in one or both
      else if (baseContent) {
        if (!oursContent && !theirsContent) {
          // Both deleted
          this.workingDir.stageDelete(path);
        } else if (!oursContent) {
          // We deleted, check if they modified
          if (theirsContent === baseContent) {
            this.workingDir.stageDelete(path);
          } else {
            conflicts.push(path);
            this.workingDir.stageDelete(path);
          }
        } else if (!theirsContent) {
          // They deleted, check if we modified
          if (oursContent === baseContent) {
            this.workingDir.stageDelete(path);
          } else {
            conflicts.push(path);
            this.workingDir.stageFile(path, oursContent);
          }
        }
      }
      // File added in only one
      else if (oursContent) {
        this.workingDir.stageFile(path, oursContent);
      } else if (theirsContent) {
        this.workingDir.stageFile(path, theirsContent);
      }
    }

    if (conflicts.length > 0) {
      return {
        success: false,
        conflicts,
        message: `Merge conflicts in ${conflicts.length} file(s)`,
      };
    }

    return { success: true };
  }

  private async getTreeFiles(treeId: string, prefix: string = ''): Promise<Map<string, string>> {
    const files = new Map<string, string>();
    const tree = await this.getTree(treeId);
    if (!tree) return files;

    for (const entry of tree.list()) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      
      if (entry.type === 'blob') {
        const blob = await this.getBlob(entry.id);
        if (blob) {
          files.set(path, blob.toString());
        }
      } else if (entry.type === 'tree') {
        const subfiles = await this.getTreeFiles(entry.id, path);
        for (const [subpath, content] of subfiles) {
          files.set(subpath, content);
        }
      }
    }

    return files;
  }

  private async isAncestor(ancestorId: string, descendantId: string): Promise<boolean> {
    const visited = new Set<string>();
    const queue = [descendantId];

    while (queue.length > 0) {
      const commitId = queue.shift()!;
      
      if (commitId === ancestorId) return true;
      if (visited.has(commitId)) continue;
      visited.add(commitId);

      const commit = await this.getCommit(commitId);
      if (commit) {
        queue.push(...commit.parentIds);
      }
    }

    return false;
  }

  private async findCommonAncestor(commit1Id: string, commit2Id: string): Promise<string | null> {
    const ancestors1 = await this.getAncestors(commit1Id);
    const queue = [commit2Id];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const commitId = queue.shift()!;
      
      if (ancestors1.has(commitId)) return commitId;
      if (visited.has(commitId)) continue;
      visited.add(commitId);

      const commit = await this.getCommit(commitId);
      if (commit) {
        queue.push(...commit.parentIds);
      }
    }

    return null;
  }

  private async getAncestors(commitId: string): Promise<Set<string>> {
    const ancestors = new Set<string>();
    const queue = [commitId];

    while (queue.length > 0) {
      const id = queue.shift()!;
      
      if (ancestors.has(id)) continue;
      ancestors.add(id);

      const commit = await this.getCommit(id);
      if (commit) {
        queue.push(...commit.parentIds);
      }
    }

    return ancestors;
  }

  // ============================================================================
  // Status & Diff
  // ============================================================================

  /**
   * Get working directory status
   */
  status(): Map<string, FileStatus> {
    return this.workingDir.getStatus();
  }

  /**
   * Get diff between two refs
   */
  async diff(from: string, to: string): Promise<DiffEntry[]> {
    const fromId = await this.refs.resolveRef(from);
    const toId = await this.refs.resolveRef(to);

    if (!fromId || !toId) {
      throw new Error('Cannot resolve references');
    }

    const fromCommit = await this.getCommit(fromId);
    const toCommit = await this.getCommit(toId);

    if (!fromCommit || !toCommit) {
      throw new Error('Cannot load commits');
    }

    const fromFiles = await this.getTreeFiles(fromCommit.treeId);
    const toFiles = await this.getTreeFiles(toCommit.treeId);

    const allPaths = new Set([...fromFiles.keys(), ...toFiles.keys()]);
    const diffs: DiffEntry[] = [];

    for (const path of allPaths) {
      const oldContent = fromFiles.get(path);
      const newContent = toFiles.get(path);

      if (!oldContent && newContent) {
        diffs.push({ path, type: 'added', newContent });
      } else if (oldContent && !newContent) {
        diffs.push({ path, type: 'deleted', oldContent });
      } else if (oldContent !== newContent) {
        diffs.push({ path, type: 'modified', oldContent, newContent });
      }
    }

    return diffs.sort((a, b) => a.path.localeCompare(b.path));
  }

  // ============================================================================
  // Tag Operations
  // ============================================================================

  /**
   * Create a tag
   */
  async tag(name: string, ref?: string): Promise<void> {
    const commitId = ref
      ? await this.refs.resolveRef(ref)
      : await this.refs.getHEADCommit();

    if (!commitId) {
      throw new Error('Cannot create tag: no commit to point to');
    }

    await this.refs.createTag(name, commitId);
  }

  /**
   * List all tags
   */
  async tags(): Promise<Array<{ name: string; commitId: string }>> {
    return await this.refs.listTags();
  }

  /**
   * Delete a tag
   */
  async deleteTag(name: string): Promise<void> {
    await this.refs.deleteTag(name);
  }

  // ============================================================================
  // Low-level Storage
  // ============================================================================

  private async putBlob(blob: Blob): Promise<string> {
    await this.storage.put(blob.id, blob.serialize());
    return blob.id;
  }

  private async getBlob(id: string): Promise<Blob | null> {
    const data = await this.storage.get(id);
    return data ? Blob.deserialize(data) : null;
  }

  private async putTree(tree: Tree): Promise<string> {
    await this.storage.put(tree.id, tree.serialize());
    return tree.id;
  }

  private async getTree(id: string): Promise<Tree | null> {
    const data = await this.storage.get(id);
    return data ? Tree.deserialize(data) : null;
  }

  private async putCommit(commit: Commit): Promise<string> {
    await this.storage.put(commit.id, commit.serialize());
    return commit.id;
  }

  private async getCommit(id: string): Promise<Commit | null> {
    const data = await this.storage.get(id);
    return data ? Commit.deserialize(data) : null;
  }
}

# Repository API Subsystem Architecture

**Version**: 1.0.0  
**Date**: January 15, 2026  
**Subsystem**: Repository API  
**Dependencies**: Core Data Model, Storage, Merge Engine

## Purpose

The Repository API Subsystem provides the high-level developer-facing interface for version control operations. It coordinates between core subsystems to deliver a clean, ergonomic API inspired by Git but optimized for application data management.

## Responsibilities

1. **Repository Lifecycle**: Initialization, opening, closing
2. **Branch Management**: Create, delete, list, switch branches
3. **Tag Management**: Create, delete, list tags
4. **Commit Operations**: Automatic staging and commit creation
5. **Working Directory**: File read/write with path-based access
6. **Checkout**: Switch branches and update working directory
7. **Merge**: High-level merge coordination with conflict handling
8. **History Traversal**: Navigate commit history
9. **Configuration**: Repository settings and user identity

## Non-Responsibilities

- Low-level object management (handled by Core Data Model)
- Storage backend details (handled by Storage)
- Merge algorithm implementation (handled by Merge Engine)
- UI for conflict resolution (client responsibility)

## Architecture

### Class: Repository (Main Entry Point)

```typescript
/**
 * Main repository interface providing high-level version control operations.
 */
export class Repository {
  private constructor(
    private readonly storage: StorageBackend,
    private readonly refs: RefsManager,
    private readonly workingDir: WorkingDirectory,
    private readonly mergeEngine: MergeEngine,
    private readonly config: RepositoryConfig
  ) {}

  /**
   * Initialize a new repository.
   * @param path - Repository path or ID
   * @param options - Initialization options
   * @returns New Repository instance
   */
  static async init(
    path: string,
    options?: InitOptions
  ): Promise<Repository> {
    // Create storage backend
    const storage = options?.storage ?? await StorageFactory.createDefault({
      repoPath: path,
      repoId: path,
    });

    // Initialize refs manager
    const refs = new RefsManager(storage);
    await refs.initialize();

    // Create initial commit
    const identity = options?.author ?? {
      name: 'User',
      email: 'user@example.com',
      timestamp: Date.now(),
    };

    const emptyTree = createTree([]);
    await storage.put(emptyTree.hash, serializeObject(emptyTree));

    const initialCommit = createCommit({
      tree: emptyTree.hash,
      parents: [],
      author: identity,
      message: options?.initialMessage ?? 'Initial commit',
    });
    await storage.put(initialCommit.hash, serializeObject(initialCommit));

    // Set up main branch
    await refs.createBranch('main', initialCommit.hash);
    await refs.setHead('main');

    // Initialize working directory
    const workingDir = new WorkingDirectory(storage, refs);
    await workingDir.checkout(initialCommit.hash);

    // Create merge engine with default strategies
    const registry = new MergeStrategyRegistry();
    registry.register(new JsonFieldMergeStrategy());
    registry.register(new LineBasedMergeStrategy());
    registry.setDefault(new LineBasedMergeStrategy());
    const mergeEngine = new MergeEngine(storage, registry);

    // Create config
    const config: RepositoryConfig = {
      author: identity,
      autoStage: options?.autoStage ?? true,
      ...options?.config,
    };

    return new Repository(storage, refs, workingDir, mergeEngine, config);
  }

  /**
   * Open an existing repository.
   * @param path - Repository path or ID
   * @param options - Open options
   * @returns Repository instance
   */
  static async open(
    path: string,
    options?: OpenOptions
  ): Promise<Repository> {
    const storage = options?.storage ?? await StorageFactory.createDefault({
      repoPath: path,
      repoId: path,
    });

    const refs = new RefsManager(storage);
    await refs.load();

    const workingDir = new WorkingDirectory(storage, refs);
    
    const registry = new MergeStrategyRegistry();
    registry.register(new JsonFieldMergeStrategy());
    registry.register(new LineBasedMergeStrategy());
    registry.setDefault(new LineBasedMergeStrategy());
    const mergeEngine = new MergeEngine(storage, registry);

    const config: RepositoryConfig = options?.config ?? {
      author: {
        name: 'User',
        email: 'user@example.com',
        timestamp: Date.now(),
      },
      autoStage: true,
    };

    return new Repository(storage, refs, workingDir, mergeEngine, config);
  }

  /**
   * Open an existing repository, or initialize if it doesn't exist.
   * Convenience method combining open() and init().
   * 
   * @param path - Repository path or ID
   * @param options - Options (used for init if needed)
   * @returns Repository instance
   */
  static async openOrInit(
    path: string,
    options?: InitOptions
  ): Promise<Repository> {
    try {
      return await Repository.open(path, options);
    } catch (err) {
      // If opening failed, try init
      return await Repository.init(path, options);
    }
  }

  // --- Branch Operations ---

  /**
   * Create a new branch.
   * @param name - Branch name
   * @param startPoint - Commit to branch from (default: HEAD)
   */
  async createBranch(name: string, startPoint?: string): Promise<void> {
    const commitHash = startPoint 
      ? await this.refs.resolve(startPoint)
      : await this.refs.getHead();

    if (!commitHash) {
      throw new Error('Cannot create branch: no start point');
    }

    await this.refs.createBranch(name, commitHash);
  }

  /**
   * Delete a branch.
   * @param name - Branch name
   * @param force - Force delete even if not fully merged
   */
  async deleteBranch(name: string, force = false): Promise<void> {
    const currentBranch = await this.refs.getCurrentBranch();
    
    if (currentBranch === name) {
      throw new Error('Cannot delete current branch');
    }

    if (!force) {
      // Check if branch is merged
      const branchHash = await this.refs.getBranch(name);
      const headHash = await this.refs.getHead();
      
      if (branchHash && headHash) {
        const isMerged = await this.isAncestor(branchHash, headHash);
        if (!isMerged) {
          throw new Error(
            `Branch '${name}' is not fully merged. Use force=true to delete anyway.`
          );
        }
      }
    }

    await this.refs.deleteBranch(name);
  }

  /**
   * List all branches.
   */
  async listBranches(): Promise<string[]> {
    return this.refs.listBranches();
  }

  /**
   * Get the current branch name.
   */
  async getCurrentBranch(): Promise<string | null> {
    return this.refs.getCurrentBranch();
  }

  // --- Commit Operations ---

  /**
   * Create a new commit with staged changes.
   * With autoStage enabled (default), all changes are automatically staged.
   * 
   * @param message - Commit message
   * @param options - Commit options
   * @returns Hash of new commit
   */
  async commit(message: string, options?: CommitOptions): Promise<SHA256Hash> {
    if (!message.trim()) {
      throw new Error('Commit message cannot be empty');
    }

    // Get staged tree (with autoStage, this includes all changes)
    const tree = await this.workingDir.getStagedTree();

    // Get current HEAD
    const headHash = await this.refs.getHead();
    const parents = headHash ? [headHash] : [];

    // Create commit
    const author = options?.author ?? this.config.author;
    const committer = options?.committer ?? author;

    const commit = createCommit({
      tree: tree.hash,
      parents,
      author,
      committer,
      message,
      metadata: options?.metadata,
    });

    // Store commit and tree
    await this.storage.put(tree.hash, serializeObject(tree));
    await this.storage.put(commit.hash, serializeObject(commit));

    // Update HEAD
    await this.refs.updateHead(commit.hash);

    return commit.hash;
  }

  /**
   * Get the commit history starting from a ref.
   * @param ref - Starting point (default: HEAD)
   * @param options - Options for controlling output
   * @returns Array of commits or commit summaries
   */
  async log(ref?: string, options?: LogOptions): Promise<Commit[] | CommitSummary[]> {
    const limit = options?.limit ?? 100;
    const includeSummary = options?.includeSummary ?? false;

    const startHash = ref
      ? await this.refs.resolve(ref)
      : await this.refs.getHead();

    if (!startHash) {
      return [];
    }

    const commits: Commit[] = [];
    const visited = new Set<string>();
    const queue = [startHash];

    while (queue.length > 0 && commits.length < limit) {
      const hash = queue.shift()!;
      
      if (visited.has(hash)) continue;
      visited.add(hash);

      const commitData = await this.storage.get(hash);
      if (!commitData) continue;

      const commit = deserializeCommit(commitData);
      commits.push(commit);

      queue.push(...commit.parents);
    }

    if (!includeSummary) {
      return commits;
    }

    // Generate summaries with file change counts
    const summaries: CommitSummary[] = [];
    for (const commit of commits) {
      const changes = await this.getCommitChangeSummary(commit);
      summaries.push({
        hash: commit.hash,
        message: commit.message,
        author: commit.author,
        timestamp: commit.author.timestamp,
        parents: commit.parents,
        metadata: commit.metadata,
        changes,
      });
    }

    return summaries;
  }

  /**
   * Get a summary of file changes in a commit.
   */
  private async getCommitChangeSummary(commit: Commit): Promise<ChangesSummary> {
    // If no parents, all files are added
    if (commit.parents.length === 0) {
      const tree = await this.loadTree(commit.tree);
      const fileCount = await this.countFilesInTree(tree);
      return {
        filesAdded: fileCount,
        filesModified: 0,
        filesDeleted: 0,
      };
    }

    // Compare with first parent
    const parentCommit = await this.loadCommit(commit.parents[0]);
    const ourTree = await this.loadTree(commit.tree);
    const parentTree = await this.loadTree(parentCommit.tree);

    return this.compareTreesSummary(parentTree, ourTree);
  }

  private async countFilesInTree(tree: Tree): Promise<number> {
    let count = 0;
    for (const entry of tree.entries) {
      if (entry.mode === TreeEntryMode.Directory) {
        const subTree = await this.loadTree(entry.hash);
        count += await this.countFilesInTree(subTree);
      } else {
        count++;
      }
    }
    return count;
  }

  private async compareTreesSummary(
    oldTree: Tree,
    newTree: Tree
  ): Promise<ChangesSummary> {
    const summary: ChangesSummary = {
      filesAdded: 0,
      filesModified: 0,
      filesDeleted: 0,
    };

    const oldEntries = new Map(oldTree.entries.map(e => [e.name, e]));
    const newEntries = new Map(newTree.entries.map(e => [e.name, e]));

    // Check for added/modified files
    for (const [name, newEntry] of newEntries) {
      const oldEntry = oldEntries.get(name);
      if (!oldEntry) {
        if (newEntry.mode === TreeEntryMode.Directory) {
          const subTree = await this.loadTree(newEntry.hash);
          summary.filesAdded += await this.countFilesInTree(subTree);
        } else {
          summary.filesAdded++;
        }
      } else if (oldEntry.hash !== newEntry.hash) {
        if (newEntry.mode === TreeEntryMode.Directory) {
          const oldSubTree = await this.loadTree(oldEntry.hash);
          const newSubTree = await this.loadTree(newEntry.hash);
          const subSummary = await this.compareTreesSummary(oldSubTree, newSubTree);
          summary.filesAdded += subSummary.filesAdded;
          summary.filesModified += subSummary.filesModified;
          summary.filesDeleted += subSummary.filesDeleted;
        } else {
          summary.filesModified++;
        }
      }
    }

    // Check for deleted files
    for (const [name, oldEntry] of oldEntries) {
      if (!newEntries.has(name)) {
        if (oldEntry.mode === TreeEntryMode.Directory) {
          const subTree = await this.loadTree(oldEntry.hash);
          summary.filesDeleted += await this.countFilesInTree(subTree);
        } else {
          summary.filesDeleted++;
        }
      }
    }

    return summary;
  }

  // --- Checkout Operations ---

  /**
   * Switch to a branch or commit.
   * Updates HEAD and working directory.
   * 
   * @param ref - Branch name or commit hash
   */
  async checkout(ref: string): Promise<void> {
    // Check for uncommitted changes
    if (!this.config.allowDirtyCheckout && await this.workingDir.hasChanges()) {
      throw new Error(
        'You have uncommitted changes. Commit or discard them before checkout.'
      );
    }

    // Resolve ref to commit hash
    const commitHash = await this.refs.resolve(ref);
    if (!commitHash) {
      throw new Error(`Cannot resolve ref: ${ref}`);
    }

    // Update working directory
    await this.workingDir.checkout(commitHash);

    // Update HEAD
    // If ref is a branch name, set HEAD to branch; otherwise detached HEAD
    const branches = await this.refs.listBranches();
    if (branches.includes(ref)) {
      await this.refs.setHead(ref);
    } else {
      await this.refs.setHeadDetached(commitHash);
    }
  }

  // --- Merge Operations ---

  /**
   * Merge a branch into the current branch.
   * @param branchName - Branch to merge
   * @returns Merge result
   */
  async merge(branchName: string): Promise<MergeOperationResult> {
    // Get current and target commits
    const currentHash = await this.refs.getHead();
    if (!currentHash) {
      throw new Error('Cannot merge: no HEAD');
    }

    const targetHash = await this.refs.getBranch(branchName);
    if (!targetHash) {
      throw new Error(`Branch not found: ${branchName}`);
    }

    // Check if already up-to-date
    if (currentHash === targetHash) {
      return {
        success: true,
        type: 'already-up-to-date',
        commitHash: currentHash,
      };
    }

    // Check if fast-forward is possible
    const isAncestor = await this.isAncestor(currentHash, targetHash);
    if (isAncestor) {
      // Fast-forward merge
      await this.refs.updateHead(targetHash);
      await this.workingDir.checkout(targetHash);

      return {
        success: true,
        type: 'fast-forward',
        commitHash: targetHash,
      };
    }

    // Three-way merge required
    const mergeResult = await this.mergeEngine.mergeCommits(currentHash, targetHash);

    if (mergeResult.conflicts.length > 0) {
      // Merge has conflicts
      return {
        success: false,
        type: 'conflict',
        conflicts: mergeResult.conflicts,
      };
    }

    // Create merge commit
    const currentCommit = await this.loadCommit(currentHash);
    const targetCommit = await this.loadCommit(targetHash);

    const mergeCommit = createCommit({
      tree: mergeResult.tree!.hash,
      parents: [currentHash, targetHash],
      author: this.config.author,
      message: `Merge branch '${branchName}'`,
    });

    await this.storage.put(mergeCommit.hash, serializeObject(mergeCommit));
    await this.refs.updateHead(mergeCommit.hash);
    await this.workingDir.checkout(mergeCommit.hash);

    return {
      success: true,
      type: 'merge-commit',
      commitHash: mergeCommit.hash,
    };
  }

  // --- File Operations (delegates to WorkingDirectory) ---

  /**
   * Write a file to the working directory.
   * With autoStage enabled (default), changes are automatically staged.
   */
  async writeFile(path: string, content: string): Promise<void> {
    await this.workingDir.writeFile(path, content);
  }

  /**
   * Read a file from the working directory.
   */
  async readFile(path: string): Promise<string> {
    return this.workingDir.readFile(path);
  }

  /**
   * Delete a file from the working directory.
   */
  async deleteFile(path: string): Promise<void> {
    await this.workingDir.deleteFile(path);
  }

  /**
   * List files in the working directory.
   * @param dirPath - Directory to list (default: root)
   * @param pattern - Optional glob pattern to filter results
   * @returns Array of file paths matching pattern
   * 
   * @example
   * // List all files
   * const all = await repo.listFiles();
   * 
   * // List files in a directory
   * const inSrc = await repo.listFiles('src');
   * 
   * // List with glob pattern
   * const jsFiles = await repo.listFiles(undefined, '**.js');
   * const shaders = await repo.listFiles('effects', '**.glsl');
   */
  async listFiles(dirPath?: string, pattern?: string): Promise<string[]> {
    const files = await this.workingDir.listFiles(dirPath);
    
    if (!pattern) {
      return files;
    }

    // Apply glob pattern filtering
    return this.filterByGlob(files, pattern);
  }

  /**
   * Simple glob pattern matching (basic implementation).
   * Supports: *, **, ? wildcards
   */
  private filterByGlob(files: string[], pattern: string): string[] {
    // Convert glob pattern to regex
    const regexPattern = pattern
      .replace(/\*\*/g, '.*')           // ** matches any path segment
      .replace(/\*/g, '[^/]*')          // * matches within segment
      .replace(/\?/g, '[^/]')           // ? matches single character
      .replace(/\./g, '\\.');           // Escape dots

    const regex = new RegExp(`^${regexPattern}$`);
    return files.filter(f => regex.test(f));
  }

  /**
   * Write multiple files in a batch operation.
   * More efficient than calling writeFile() repeatedly.
   * 
   * @param files - Map of path -> content
   */
  async writeFiles(files: Map<string, string>): Promise<void> {
    await this.workingDir.writeFiles(files);
  }

  /**
   * Read multiple files in a batch operation.
   * More efficient than calling readFile() repeatedly.
   * 
   * @param paths - Array of file paths to read
   * @returns Map of path -> content
   */
  async readFiles(paths: string[]): Promise<Map<string, string>> {
    return this.workingDir.readFiles(paths);
  }

  /**
   * Check if working directory has uncommitted changes.
   */
  async hasChanges(): Promise<boolean> {
    return this.workingDir.hasChanges();
  }

  // --- Tag Operations ---

  /**
   * Create a tag.
   * @param name - Tag name
   * @param ref - Commit to tag (default: HEAD)
   */
  async createTag(name: string, ref?: string): Promise<void> {
    const commitHash = ref
      ? await this.refs.resolve(ref)
      : await this.refs.getHead();

    if (!commitHash) {
      throw new Error('Cannot create tag: no commit');
    }

    await this.refs.createTag(name, commitHash);
  }

  /**
   * Delete a tag.
   */
  async deleteTag(name: string): Promise<void> {
    await this.refs.deleteTag(name);
  }

  /**
   * List all tags.
   */
  async listTags(): Promise<string[]> {
    return this.refs.listTags();
  }

  // --- Configuration ---

  /**
   * Get repository configuration.
   */
  getConfig(): Readonly<RepositoryConfig> {
    return { ...this.config };
  }

  /**
   * Update repository configuration.
   */
  updateConfig(updates: Partial<RepositoryConfig>): void {
    Object.assign(this.config, updates);
  }

  /**
   * Access the merge strategy registry for customization.
   */
  get mergeRegistry(): MergeStrategyRegistry {
    return this.mergeEngine['registry']; // Access through merge engine
  }

  // --- Lifecycle ---

  /**
   * Close the repository and release resources.
   */
  async close(): Promise<void> {
    await this.storage.close();
  }

  // --- Helper Methods ---

  private async loadCommit(hash: SHA256Hash): Promise<Commit> {
    const data = await this.storage.get(hash);
    if (!data) throw new Error(`Commit not found: ${hash}`);
    return deserializeCommit(data);
  }

  private async loadTree(hash: SHA256Hash): Promise<Tree> {
    const data = await this.storage.get(hash);
    if (!data) throw new Error(`Tree not found: ${hash}`);
    return deserializeTree(data);
  }

  private async isAncestor(ancestor: SHA256Hash, descendant: SHA256Hash): Promise<boolean> {
    const visited = new Set<string>();
    const queue = [descendant];

    while (queue.length > 0) {
      const hash = queue.shift()!;
      
      if (hash === ancestor) {
        return true;
      }

      if (visited.has(hash)) continue;
      visited.add(hash);

      const commit = await this.loadCommit(hash);
      queue.push(...commit.parents);
    }

    return false;
  }
}
```

### Supporting Types

```typescript
export interface InitOptions {
  author?: CommitIdentity;
  initialMessage?: string;
  storage?: StorageBackend;
  autoStage?: boolean;
  config?: Partial<RepositoryConfig>;
}

export interface OpenOptions {
  storage?: StorageBackend;
  config?: Partial<RepositoryConfig>;
}

export interface CommitOptions {
  author?: CommitIdentity;
  committer?: CommitIdentity;
  metadata?: Record<string, unknown>;
}

export interface RepositoryConfig {
  author: CommitIdentity;
  autoStage: boolean;
  allowDirtyCheckout?: boolean;
}

export interface MergeOperationResult {
  success: boolean;
  type: 'already-up-to-date' | 'fast-forward' | 'merge-commit' | 'conflict';
  commitHash?: SHA256Hash;
  conflicts?: MergeConflict[];
}

export interface LogOptions {
  limit?: number;                // Maximum commits to return (default: 100)
  includeSummary?: boolean;      // Include file change counts (default: false)
}

export interface CommitSummary {
  hash: SHA256Hash;
  message: string;
  author: CommitIdentity;
  timestamp: number;
  parents: ReadonlyArray<SHA256Hash>;
  metadata?: Record<string, unknown>;
  changes: ChangesSummary;
}

export interface ChangesSummary {
  filesAdded: number;
  filesModified: number;
  filesDeleted: number;
}
```

### Class: RefsManager

```typescript
/**
 * Manages refs (branches, tags, HEAD).
 * Stores refs as special objects in storage.
 */
export class RefsManager {
  private head: RefPointer | null = null;
  private branches: Map<string, SHA256Hash> = new Map();
  private tags: Map<string, SHA256Hash> = new Map();

  constructor(private readonly storage: StorageBackend) {}

  async initialize(): Promise<void> {
    // Initialize empty refs
    this.head = null;
    this.branches.clear();
    this.tags.clear();
    await this.save();
  }

  async load(): Promise<void> {
    const refsData = await this.storage.get('refs' as SHA256Hash);
    if (refsData) {
      const refs = JSON.parse(refsData);
      this.head = refs.head;
      this.branches = new Map(Object.entries(refs.branches));
      this.tags = new Map(Object.entries(refs.tags));
    }
  }

  async save(): Promise<void> {
    const refsData = JSON.stringify({
      head: this.head,
      branches: Object.fromEntries(this.branches),
      tags: Object.fromEntries(this.tags),
    });
    await this.storage.put('refs' as SHA256Hash, refsData);
  }

  async createBranch(name: string, commitHash: SHA256Hash): Promise<void> {
    if (this.branches.has(name)) {
      throw new Error(`Branch already exists: ${name}`);
    }
    this.branches.set(name, commitHash);
    await this.save();
  }

  async deleteBranch(name: string): Promise<void> {
    if (!this.branches.has(name)) {
      throw new Error(`Branch not found: ${name}`);
    }
    this.branches.delete(name);
    await this.save();
  }

  async getBranch(name: string): Promise<SHA256Hash | null> {
    return this.branches.get(name) ?? null;
  }

  async updateBranch(name: string, commitHash: SHA256Hash): Promise<void> {
    this.branches.set(name, commitHash);
    await this.save();
  }

  async listBranches(): Promise<string[]> {
    return Array.from(this.branches.keys());
  }

  async createTag(name: string, commitHash: SHA256Hash): Promise<void> {
    if (this.tags.has(name)) {
      throw new Error(`Tag already exists: ${name}`);
    }
    this.tags.set(name, commitHash);
    await this.save();
  }

  async deleteTag(name: string): Promise<void> {
    if (!this.tags.has(name)) {
      throw new Error(`Tag not found: ${name}`);
    }
    this.tags.delete(name);
    await this.save();
  }

  async listTags(): Promise<string[]> {
    return Array.from(this.tags.keys());
  }

  async setHead(branchName: string): Promise<void> {
    if (!this.branches.has(branchName)) {
      throw new Error(`Branch not found: ${branchName}`);
    }
    this.head = { type: 'branch', ref: branchName };
    await this.save();
  }

  async setHeadDetached(commitHash: SHA256Hash): Promise<void> {
    this.head = { type: 'detached', hash: commitHash };
    await this.save();
  }

  async getHead(): Promise<SHA256Hash | null> {
    if (!this.head) return null;

    if (this.head.type === 'branch') {
      return this.branches.get(this.head.ref) ?? null;
    } else {
      return this.head.hash;
    }
  }

  async getCurrentBranch(): Promise<string | null> {
    return this.head?.type === 'branch' ? this.head.ref : null;
  }

  async updateHead(commitHash: SHA256Hash): Promise<void> {
    if (this.head?.type === 'branch') {
      await this.updateBranch(this.head.ref, commitHash);
    } else {
      await this.setHeadDetached(commitHash);
    }
  }

  async resolve(ref: string): Promise<SHA256Hash | null> {
    // Try as branch
    const branchHash = this.branches.get(ref);
    if (branchHash) return branchHash;

    // Try as tag
    const tagHash = this.tags.get(ref);
    if (tagHash) return tagHash;

    // Try as commit hash
    if (isSHA256Hash(ref)) {
      return ref;
    }

    // Special refs
    if (ref === 'HEAD') {
      return this.getHead();
    }

    return null;
  }
}

type RefPointer =
  | { type: 'branch'; ref: string }
  | { type: 'detached'; hash: SHA256Hash };
```

### Class: WorkingDirectory

```typescript
/**
 * Manages the working directory state.
 * Provides file operations and automatic staging (if enabled).
 */
export class WorkingDirectory {
  private currentTree: Tree;
  private stagedChanges: Map<string, string | null> = new Map(); // path -> content (null = deleted)

  constructor(
    private readonly storage: StorageBackend,
    private readonly refs: RefsManager
  ) {
    this.currentTree = createTree([]);
  }

  async checkout(commitHash: SHA256Hash): Promise<void> {
    const commitData = await this.storage.get(commitHash);
    if (!commitData) throw new Error(`Commit not found: ${commitHash}`);

    const commit = deserializeCommit(commitData);
    const treeData = await this.storage.get(commit.tree);
    if (!treeData) throw new Error(`Tree not found: ${commit.tree}`);

    this.currentTree = deserializeTree(treeData);
    this.stagedChanges.clear();
  }

  async writeFile(path: string, content: string): Promise<void> {
    this.stagedChanges.set(path, content);
  }

  async readFile(path: string): Promise<string> {
    // Check staged changes first
    if (this.stagedChanges.has(path)) {
      const content = this.stagedChanges.get(path);
      if (content === null) {
        throw new Error(`File deleted: ${path}`);
      }
      return content;
    }

    // Read from current tree
    return this.readFileFromTree(this.currentTree, path);
  }

  async deleteFile(path: string): Promise<void> {
    this.stagedChanges.set(path, null);
  }

  async listFiles(dirPath = ''): Promise<string[]> {
    const files: string[] = [];
    await this.collectFilesFromTree(this.currentTree, dirPath, files);
    
    // Add staged files
    for (const [path, content] of this.stagedChanges) {
      if (content !== null && path.startsWith(dirPath)) {
        if (!files.includes(path)) {
          files.push(path);
        }
      }
    }

    return files.sort();
  }

  async hasChanges(): Promise<boolean> {
    return this.stagedChanges.size > 0;
  }

  async getStagedTree(): Promise<Tree> {
    if (this.stagedChanges.size === 0) {
      return this.currentTree;
    }

    // Build new tree with staged changes
    return this.buildTreeWithChanges(this.currentTree, this.stagedChanges);
  }

  /**
   * Write multiple files in a batch.
   * More efficient than calling writeFile() repeatedly.
   */
  async writeFiles(files: Map<string, string>): Promise<void> {
    for (const [path, content] of files) {
      this.stagedChanges.set(path, content);
    }
  }

  /**
   * Read multiple files in a batch.
   * More efficient than calling readFile() repeatedly.
   */
  async readFiles(paths: string[]): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    
    for (const path of paths) {
      try {
        const content = await this.readFile(path);
        result.set(path, content);
      } catch (err) {
        // Skip files that don't exist
      }
    }

    return result;
  }

  private async readFileFromTree(tree: Tree, path: string): Promise<string> {
    const parts = path.split('/');
    let currentTree = tree;

    // Navigate to file
    for (let i = 0; i < parts.length - 1; i++) {
      const entry = findEntry(currentTree, parts[i]);
      if (!entry || entry.mode !== TreeEntryMode.Directory) {
        throw new Error(`Path not found: ${path}`);
      }

      const treeData = await this.storage.get(entry.hash);
      if (!treeData) throw new Error(`Tree not found: ${entry.hash}`);
      currentTree = deserializeTree(treeData);
    }

    // Get file entry
    const fileName = parts[parts.length - 1];
    const fileEntry = findEntry(currentTree, fileName);
    if (!fileEntry || fileEntry.mode === TreeEntryMode.Directory) {
      throw new Error(`File not found: ${path}`);
    }

    // Load blob
    const blobData = await this.storage.get(fileEntry.hash);
    if (!blobData) throw new Error(`Blob not found: ${fileEntry.hash}`);
    const blob = deserializeBlob(blobData);
    
    return blob.content;
  }

  private async collectFilesFromTree(tree: Tree, prefix: string, files: string[]): Promise<void> {
    for (const entry of tree.entries) {
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (entry.mode === TreeEntryMode.Directory) {
        const treeData = await this.storage.get(entry.hash);
        if (treeData) {
          const subTree = deserializeTree(treeData);
          await this.collectFilesFromTree(subTree, fullPath, files);
        }
      } else {
        files.push(fullPath);
      }
    }
  }

  private async buildTreeWithChanges(
    baseTree: Tree,
    changes: Map<string, string | null>
  ): Promise<Tree> {
    // Group changes by directory
    const entries = new Map<string, TreeEntry>();
    
    // Copy existing entries
    for (const entry of baseTree.entries) {
      entries.set(entry.name, entry);
    }

    // Apply changes (simplified - full implementation would handle nested paths)
    for (const [path, content] of changes) {
      const parts = path.split('/');
      const name = parts[parts.length - 1];

      if (content === null) {
        // Deletion
        entries.delete(name);
      } else {
        // Addition/modification
        const blob = createBlob(content);
        await this.storage.put(blob.hash, serializeObject(blob));

        entries.set(name, {
          name,
          mode: TreeEntryMode.File,
          hash: blob.hash,
        });
      }
    }

    return createTree(Array.from(entries.values()));
  }
}
```

## Dependency Injection Pattern

All subsystems use dependency injection for testability:

```typescript
// Example: Custom storage backend
const customStorage = new MyCustomStorage();
const repo = await Repository.init('./repo', {
  storage: customStorage,
});

// Example: Custom merge strategies
const repo = await Repository.open('./repo');
repo.mergeRegistry.register(new MyCustomMergeStrategy());
```

## Testing Strategy

### Unit Tests (tests/api/)

```typescript
describe('Repository', () => {
  let storage: InMemoryStorage;
  let repo: Repository;

  beforeEach(async () => {
    storage = new InMemoryStorage();
    repo = await Repository.init('test-repo', { storage });
  });

  afterEach(async () => {
    await repo.close();
  });

  test('init creates repository with initial commit', async () => {
    const log = await repo.log();
    expect(log).toHaveLength(1);
    expect(log[0].message).toBe('Initial commit');
  });

  test('writeFile and commit creates new commit', async () => {
    await repo.writeFile('test.txt', 'hello');
    const commitHash = await repo.commit('Add test file');

    const commits = await repo.log();
    expect(commits).toHaveLength(2);
    expect(commits[0].hash).toBe(commitHash);
  });

  test('createBranch and checkout switches branch', async () => {
    await repo.createBranch('feature');
    await repo.checkout('feature');

    const currentBranch = await repo.getCurrentBranch();
    expect(currentBranch).toBe('feature');
  });

  test('merge fast-forwards when possible', async () => {
    await repo.writeFile('a.txt', 'a');
    await repo.commit('Add a');

    await repo.createBranch('feature');
    await repo.checkout('feature');
    await repo.writeFile('b.txt', 'b');
    await repo.commit('Add b');

    await repo.checkout('main');
    const result = await repo.merge('feature');

    expect(result.success).toBe(true);
    expect(result.type).toBe('fast-forward');
  });

  test('merge creates merge commit for divergent branches', async () => {
    await repo.writeFile('a.txt', 'a');
    await repo.commit('Add a');

    await repo.createBranch('feature');
    
    await repo.writeFile('b.txt', 'b');
    await repo.commit('Add b on main');

    await repo.checkout('feature');
    await repo.writeFile('c.txt', 'c');
    await repo.commit('Add c on feature');

    await repo.checkout('main');
    const result = await repo.merge('feature');

    expect(result.success).toBe(true);
    expect(result.type).toBe('merge-commit');

    const commits = await repo.log();
    const mergeCommit = commits[0];
    expect(mergeCommit.parents).toHaveLength(2);
  });

  test('merge detects conflicts', async () => {
    await repo.writeFile('conflict.txt', 'original');
    await repo.commit('Add file');

    await repo.createBranch('feature');

    await repo.writeFile('conflict.txt', 'main version');
    await repo.commit('Modify on main');

    await repo.checkout('feature');
    await repo.writeFile('conflict.txt', 'feature version');
    await repo.commit('Modify on feature');

    await repo.checkout('main');
    const result = await repo.merge('feature');

    expect(result.success).toBe(false);
    expect(result.type).toBe('conflict');
    expect(result.conflicts).toBeDefined();
    expect(result.conflicts!.length).toBeGreaterThan(0);
  });
});
```

### Integration Tests

Full end-to-end workflows testing all subsystems together.

### Coverage Target
- **Line Coverage**: >85%
- **Branch Coverage**: >80%
- **Integration scenarios**: All major workflows

## Performance Characteristics

- **Repository init**: <50ms
- **Commit operation**: <100ms (typical file count)
- **Branch creation**: <5ms
- **Checkout**: <150ms (typical repo size)
- **Merge (no conflicts)**: <300ms
- **Log (100 commits)**: <50ms

## Dependencies

All internal - no external dependencies for core API.

## Usage Examples

### Basic Workflow

```typescript
import { Repository } from 'jigitty';

// Initialize repository
const repo = await Repository.init('./my-data');

// Write and commit data
await repo.writeFile('config.json', JSON.stringify({ version: 1 }));
await repo.commit('Initial configuration');

// Create feature branch
await repo.createBranch('experiment');
await repo.checkout('experiment');

// Make experimental changes
await repo.writeFile('config.json', JSON.stringify({ version: 2, experimental: true }));
await repo.commit('Try experimental feature');

// Switch back and merge
await repo.checkout('main');
const result = await repo.merge('experiment');

if (result.success) {
  console.log('Merge successful!');
} else {
  console.log('Conflicts:', result.conflicts);
}

await repo.close();
```

### Visual Effects Generator Use Case

```typescript
// Initialize repo for shader code
const repo = await Repository.init('./effects', {
  author: {
    name: 'AI Generator',
    email: 'ai@effects.app',
    timestamp: Date.now(),
  },
});

// Store initial shader
await repo.writeFile('shader.glsl', generateShader(prompt1));
await repo.commit('Generate initial effect', {
  metadata: { promptId: 'prompt-1', prompt: prompt1 },
});

// Branch for variation
await repo.createBranch('variation-1');
await repo.checkout('variation-1');
await repo.writeFile('shader.glsl', generateShader(prompt2));
await repo.commit('Try color variation', {
  metadata: { promptId: 'prompt-2', prompt: prompt2 },
});

// If variation is good, merge back
await repo.checkout('main');
await repo.merge('variation-1');
```

---

**Review Checklist**:
- [ ] Repository interface is clean and Git-like
- [ ] Automatic staging enabled by default (POC validated)
- [ ] All operations use dependency injection
- [ ] Working directory handles nested paths
- [ ] Merge operations cover all cases (fast-forward, merge commit, conflict)
- [ ] Refs management is robust
- [ ] Error handling is comprehensive
- [ ] Tests cover all major workflows

import { Blob, Tree, TreeEntry } from './primitives.js';

/**
 * File status in working directory
 */
export type FileStatus = 'unmodified' | 'added' | 'modified' | 'deleted';

/**
 * Working directory file information
 */
export interface WorkingFile {
  path: string;
  content: Buffer;
  status: FileStatus;
}

/**
 * WorkingDirectory: Manages the staging area and file operations
 * Similar to Git's index/staging area
 */
export class WorkingDirectory {
  // Staged files ready for commit
  private staged = new Map<string, Buffer | null>();
  
  // Current tree state (from HEAD commit)
  private currentTree = new Map<string, string>();

  constructor() {}

  // ============================================================================
  // Staging Operations
  // ============================================================================

  /**
   * Stage a file for commit
   */
  stageFile(path: string, content: Buffer | string): void {
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf-8');
    this.staged.set(path, buffer);
  }

  /**
   * Stage a file deletion
   */
  stageDelete(path: string): void {
    this.staged.set(path, null);
  }

  /**
   * Unstage a file
   */
  unstage(path: string): void {
    this.staged.delete(path);
  }

  /**
   * Unstage all files
   */
  unstageAll(): void {
    this.staged.clear();
  }

  /**
   * Get staged file content
   */
  getStagedFile(path: string): Buffer | null | undefined {
    return this.staged.get(path);
  }

  /**
   * Check if file is staged
   */
  isStaged(path: string): boolean {
    return this.staged.has(path);
  }

  /**
   * Get all staged files
   */
  getStagedFiles(): Map<string, Buffer | null> {
    return new Map(this.staged);
  }

  /**
   * Check if there are any staged changes
   */
  hasStaged(): boolean {
    return this.staged.size > 0;
  }

  // ============================================================================
  // Working Tree State
  // ============================================================================

  /**
   * Load tree state from a tree object
   */
  async loadTree(
    tree: Tree | null,
    getBlob: (id: string) => Promise<Blob | null>,
    getTree?: (id: string) => Promise<Tree | null>,
    prefix: string = ''
  ): Promise<void> {
    this.currentTree.clear();
    
    if (!tree) return;

    await this.loadTreeRecursive(tree, getBlob, getTree || (async () => null), prefix);
  }

  private async loadTreeRecursive(
    tree: Tree,
    getBlob: (id: string) => Promise<Blob | null>,
    getTree: (id: string) => Promise<Tree | null>,
    prefix: string
  ): Promise<void> {
    for (const entry of tree.list()) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      
      if (entry.type === 'blob') {
        this.currentTree.set(path, entry.id);
      } else if (entry.type === 'tree') {
        // Recursively load subtree
        const subtree = await getTree(entry.id);
        if (subtree) {
          await this.loadTreeRecursive(subtree, getBlob, getTree, path);
        }
      }
    }
  }

  /**
   * Get file status
   */
  getFileStatus(path: string): FileStatus {
    const isInCurrentTree = this.currentTree.has(path);
    const isInStaged = this.staged.has(path);

    if (!isInStaged) {
      return 'unmodified';
    }

    const stagedContent = this.staged.get(path);
    
    if (stagedContent === null) {
      return 'deleted';
    }

    if (!isInCurrentTree) {
      return 'added';
    }

    return 'modified';
  }

  /**
   * Get status for all files
   */
  getStatus(): Map<string, FileStatus> {
    const status = new Map<string, FileStatus>();

    // Check all staged files
    for (const path of this.staged.keys()) {
      status.set(path, this.getFileStatus(path));
    }

    return status;
  }

  /**
   * Get file from current tree
   */
  getFile(path: string): string | null {
    return this.currentTree.get(path) || null;
  }

  /**
   * List all files in current tree
   */
  listFiles(): string[] {
    return Array.from(this.currentTree.keys()).sort();
  }

  // ============================================================================
  // Tree Building
  // ============================================================================

  /**
   * Build a tree from staged changes
   * Returns entries for a new tree incorporating staged changes
   */
  async buildTree(
    getBlob: (id: string) => Promise<Blob | null>,
    putBlob: (blob: Blob) => Promise<string>,
    putTree: (tree: Tree) => Promise<string>
  ): Promise<Tree> {
    // Merge current tree with staged changes
    const files = new Map<string, string>();

    // Start with current tree
    for (const [path, blobId] of this.currentTree) {
      files.set(path, blobId);
    }

    // Apply staged changes
    for (const [path, content] of this.staged) {
      if (content === null) {
        // Deletion
        files.delete(path);
      } else {
        // Addition or modification
        const blob = new Blob(content);
        const blobId = await putBlob(blob);
        files.set(path, blobId);
      }
    }

    // Build tree structure from flat file list
    return await this.buildTreeFromFiles(files, putTree);
  }

  private async buildTreeFromFiles(
    files: Map<string, string>,
    putTree: (tree: Tree) => Promise<string>
  ): Promise<Tree> {
    // Build hierarchical structure
    const root: TreeNode = { type: 'tree', children: new Map() };

    for (const [path, blobId] of files) {
      const parts = path.split('/');
      let current = root;

      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        let child = current.children.get(part);
        
        if (!child) {
          child = { type: 'tree', children: new Map() };
          current.children.set(part, child);
        }
        
        if (child.type !== 'tree') {
          throw new Error(`Path conflict: ${parts.slice(0, i + 1).join('/')} is both file and directory`);
        }
        
        current = child;
      }

      const fileName = parts[parts.length - 1];
      current.children.set(fileName, { type: 'blob', id: blobId });
    }

    // Convert to Tree objects recursively
    return await this.treeNodeToTree(root, putTree);
  }

  private async treeNodeToTree(
    node: TreeNode,
    putTree: (tree: Tree) => Promise<string>
  ): Promise<Tree> {
    if (node.type !== 'tree') {
      throw new Error('Cannot convert blob node to tree');
    }

    const entries: TreeEntry[] = [];

    for (const [name, child] of node.children) {
      if (child.type === 'blob') {
        entries.push({ name, id: child.id, type: 'blob' });
      } else {
        const subtree = await this.treeNodeToTree(child, putTree);
        const subtreeId = await putTree(subtree);
        entries.push({ name, id: subtreeId, type: 'tree' });
      }
    }

    return new Tree(entries);
  }
}

/**
 * Internal tree node for building tree structure
 */
type TreeNode = 
  | { type: 'tree'; children: Map<string, TreeNode> }
  | { type: 'blob'; id: string };

import { StorageBackend } from './primitives.js';

/**
 * Reference types
 */
export type RefType = 'branch' | 'tag' | 'head';

/**
 * Reference: Named pointer to a commit
 */
export interface Ref {
  name: string;
  commitId: string;
  type: RefType;
}

/**
 * RefManager: Manages branches, tags, and HEAD
 */
export class RefManager {
  private readonly REF_PREFIX = 'refs/';
  private readonly HEAD_KEY = 'HEAD';
  private readonly BRANCH_PREFIX = 'refs/heads/';
  private readonly TAG_PREFIX = 'refs/tags/';

  constructor(private storage: StorageBackend) {}

  // ============================================================================
  // HEAD Management
  // ============================================================================

  /**
   * Get current HEAD reference
   * Returns either a commit ID (detached HEAD) or a branch name (symbolic ref)
   */
  async getHEAD(): Promise<{ type: 'detached' | 'symbolic'; value: string } | null> {
    const data = await this.storage.get(this.HEAD_KEY);
    if (!data) return null;

    const value = data.toString('utf-8');
    
    if (value.startsWith('ref: ')) {
      // Symbolic reference to a branch
      const branchName = value.substring(5);
      return { type: 'symbolic', value: branchName };
    } else {
      // Detached HEAD pointing to commit
      return { type: 'detached', value };
    }
  }

  /**
   * Get the commit ID that HEAD points to
   */
  async getHEADCommit(): Promise<string | null> {
    const head = await this.getHEAD();
    if (!head) return null;

    if (head.type === 'detached') {
      return head.value;
    } else {
      // Resolve branch to commit
      return await this.getBranch(head.value);
    }
  }

  /**
   * Set HEAD to point to a branch (symbolic ref)
   */
  async setHEADToBranch(branchName: string): Promise<void> {
    await this.storage.put(this.HEAD_KEY, Buffer.from(`ref: ${branchName}`, 'utf-8'));
  }

  /**
   * Set HEAD to point directly to a commit (detached HEAD)
   */
  async setHEADToCommit(commitId: string): Promise<void> {
    await this.storage.put(this.HEAD_KEY, Buffer.from(commitId, 'utf-8'));
  }

  /**
   * Get the current branch name (null if detached HEAD)
   */
  async getCurrentBranch(): Promise<string | null> {
    const head = await this.getHEAD();
    return head?.type === 'symbolic' ? head.value : null;
  }

  // ============================================================================
  // Branch Operations
  // ============================================================================

  /**
   * Create or update a branch
   */
  async createBranch(name: string, commitId: string): Promise<void> {
    const key = this.BRANCH_PREFIX + name;
    await this.storage.put(key, Buffer.from(commitId, 'utf-8'));
  }

  /**
   * Get commit ID for a branch
   */
  async getBranch(name: string): Promise<string | null> {
    const key = this.BRANCH_PREFIX + name;
    const data = await this.storage.get(key);
    return data ? data.toString('utf-8') : null;
  }

  /**
   * Check if branch exists
   */
  async hasBranch(name: string): Promise<boolean> {
    const key = this.BRANCH_PREFIX + name;
    return await this.storage.has(key);
  }

  /**
   * Delete a branch
   */
  async deleteBranch(name: string): Promise<void> {
    const key = this.BRANCH_PREFIX + name;
    await this.storage.delete(key);
  }

  /**
   * List all branches
   */
  async listBranches(): Promise<Array<{ name: string; commitId: string }>> {
    const keys = await this.storage.list();
    const branches: Array<{ name: string; commitId: string }> = [];

    for (const key of keys) {
      if (key.startsWith(this.BRANCH_PREFIX)) {
        const name = key.substring(this.BRANCH_PREFIX.length);
        const data = await this.storage.get(key);
        if (data) {
          branches.push({ name, commitId: data.toString('utf-8') });
        }
      }
    }

    return branches.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Update current branch to new commit
   */
  async updateCurrentBranch(commitId: string): Promise<void> {
    const currentBranch = await this.getCurrentBranch();
    if (!currentBranch) {
      throw new Error('Cannot update branch: HEAD is detached');
    }
    await this.createBranch(currentBranch, commitId);
  }

  // ============================================================================
  // Tag Operations
  // ============================================================================

  /**
   * Create a tag
   */
  async createTag(name: string, commitId: string): Promise<void> {
    const key = this.TAG_PREFIX + name;
    if (await this.storage.has(key)) {
      throw new Error(`Tag '${name}' already exists`);
    }
    await this.storage.put(key, Buffer.from(commitId, 'utf-8'));
  }

  /**
   * Get commit ID for a tag
   */
  async getTag(name: string): Promise<string | null> {
    const key = this.TAG_PREFIX + name;
    const data = await this.storage.get(key);
    return data ? data.toString('utf-8') : null;
  }

  /**
   * Check if tag exists
   */
  async hasTag(name: string): Promise<boolean> {
    const key = this.TAG_PREFIX + name;
    return await this.storage.has(key);
  }

  /**
   * Delete a tag
   */
  async deleteTag(name: string): Promise<void> {
    const key = this.TAG_PREFIX + name;
    await this.storage.delete(key);
  }

  /**
   * List all tags
   */
  async listTags(): Promise<Array<{ name: string; commitId: string }>> {
    const keys = await this.storage.list();
    const tags: Array<{ name: string; commitId: string }> = [];

    for (const key of keys) {
      if (key.startsWith(this.TAG_PREFIX)) {
        const name = key.substring(this.TAG_PREFIX.length);
        const data = await this.storage.get(key);
        if (data) {
          tags.push({ name, commitId: data.toString('utf-8') });
        }
      }
    }

    return tags.sort((a, b) => a.name.localeCompare(b.name));
  }

  // ============================================================================
  // Reference Resolution
  // ============================================================================

  /**
   * Resolve any ref name (branch, tag, or commit ID) to a commit ID
   */
  async resolveRef(ref: string): Promise<string | null> {
    // Try as commit ID first (direct reference)
    if (/^[0-9a-f]{64}$/.test(ref)) {
      return ref;
    }

    // Try as branch
    const branchCommit = await this.getBranch(ref);
    if (branchCommit) return branchCommit;

    // Try as tag
    const tagCommit = await this.getTag(ref);
    if (tagCommit) return tagCommit;

    // Try special refs
    if (ref === 'HEAD') {
      return await this.getHEADCommit();
    }

    return null;
  }
}

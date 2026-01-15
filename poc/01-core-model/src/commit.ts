import crypto from 'crypto';

/**
 * CommitMetadata: Flexible metadata for commits
 */
export interface CommitMetadata {
  author?: string;
  timestamp?: number;
  [key: string]: any;
}

/**
 * Commit: Immutable snapshot with parent references and metadata
 * - Points to a tree (the snapshot)
 * - References parent commit(s) for history
 * - Contains metadata (author, message, timestamp, custom data)
 * - Content-addressed by hash of its structure
 */
export class Commit {
  readonly id: string;
  readonly treeId: string;
  readonly parentIds: string[];
  readonly message: string;
  readonly metadata: CommitMetadata;
  readonly timestamp: number;

  constructor(
    treeId: string,
    message: string,
    parentIds: string[] = [],
    metadata: CommitMetadata = {}
  ) {
    this.treeId = treeId;
    this.parentIds = [...parentIds]; // Defensive copy
    this.message = message;
    this.timestamp = metadata.timestamp ?? Date.now();
    
    // Merge provided metadata with timestamp
    this.metadata = {
      ...metadata,
      timestamp: this.timestamp,
    };
    
    // Compute content-addressed ID
    this.id = this.computeHash();
  }

  private computeHash(): string {
    // Hash based on tree, parents, message, and metadata
    const content = JSON.stringify({
      tree: this.treeId,
      parents: this.parentIds.sort(), // Sort for determinism
      message: this.message,
      metadata: this.metadata,
    });
    
    const hash = crypto.createHash('sha256');
    hash.update(content);
    return hash.digest('hex');
  }

  /**
   * Check if this is a root commit (no parents)
   */
  isRoot(): boolean {
    return this.parentIds.length === 0;
  }

  /**
   * Check if this is a merge commit (multiple parents)
   */
  isMerge(): boolean {
    return this.parentIds.length > 1;
  }

  /**
   * Get number of parents
   */
  getParentCount(): number {
    return this.parentIds.length;
  }

  /**
   * Serialize commit for storage
   */
  serialize(): string {
    return JSON.stringify({
      type: 'commit',
      id: this.id,
      tree: this.treeId,
      parents: this.parentIds,
      message: this.message,
      metadata: this.metadata,
    });
  }

  /**
   * Deserialize commit from storage
   */
  static deserialize(data: string): Commit {
    const obj = JSON.parse(data);
    if (obj.type !== 'commit') {
      throw new Error(`Expected type 'commit', got '${obj.type}'`);
    }
    
    const commit = new Commit(
      obj.tree,
      obj.message,
      obj.parents,
      obj.metadata
    );
    
    // Verify hash matches
    if (commit.id !== obj.id) {
      throw new Error(`Hash mismatch: expected ${obj.id}, got ${commit.id}`);
    }
    
    return commit;
  }

  /**
   * Builder pattern for creating commits
   */
  static builder(): CommitBuilder {
    return new CommitBuilder();
  }
}

/**
 * CommitBuilder: Fluent API for building commits
 */
export class CommitBuilder {
  private treeId?: string;
  private message?: string;
  private parentIds: string[] = [];
  private metadata: CommitMetadata = {};

  setTree(treeId: string): this {
    this.treeId = treeId;
    return this;
  }

  setMessage(message: string): this {
    this.message = message;
    return this;
  }

  addParent(parentId: string): this {
    this.parentIds.push(parentId);
    return this;
  }

  setParents(parentIds: string[]): this {
    this.parentIds = [...parentIds];
    return this;
  }

  setMetadata(metadata: CommitMetadata): this {
    this.metadata = { ...metadata };
    return this;
  }

  addMetadata(key: string, value: any): this {
    this.metadata[key] = value;
    return this;
  }

  setAuthor(author: string): this {
    this.metadata.author = author;
    return this;
  }

  setTimestamp(timestamp: number): this {
    this.metadata.timestamp = timestamp;
    return this;
  }

  build(): Commit {
    if (!this.treeId) {
      throw new Error('Tree ID is required');
    }
    if (!this.message) {
      throw new Error('Message is required');
    }
    
    return new Commit(
      this.treeId,
      this.message,
      this.parentIds,
      this.metadata
    );
  }
}

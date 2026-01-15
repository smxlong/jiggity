import crypto from 'crypto';

/**
 * Blob: Fundamental unit of content storage
 * Immutable content with content-addressed ID
 */
export class Blob {
  readonly id: string;
  readonly content: Buffer;
  readonly size: number;

  constructor(content: Buffer | string) {
    this.content = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf-8');
    this.size = this.content.length;
    this.id = this.computeHash();
  }

  private computeHash(): string {
    const hash = crypto.createHash('sha256');
    hash.update(this.content);
    return hash.digest('hex');
  }

  asString(): string {
    return this.content.toString('utf-8');
  }

  asBuffer(): Buffer {
    return this.content;
  }
}

/**
 * TreeEntry: Single entry in a tree
 */
export interface TreeEntry {
  name: string;
  id: string;
  type: 'blob' | 'tree';
}

/**
 * Tree: Hierarchical structure organizing blobs and subtrees
 */
export class Tree {
  readonly id: string;
  readonly entries: Map<string, TreeEntry>;

  constructor(entries: TreeEntry[] = []) {
    this.entries = new Map();
    for (const entry of entries) {
      this.entries.set(entry.name, entry);
    }
    this.id = this.computeHash();
  }

  private computeHash(): string {
    const sorted = Array.from(this.entries.values()).sort((a, b) => 
      a.name.localeCompare(b.name)
    );
    const content = JSON.stringify(sorted);
    const hash = crypto.createHash('sha256');
    hash.update(content);
    return hash.digest('hex');
  }

  getEntry(name: string): TreeEntry | undefined {
    return this.entries.get(name);
  }

  hasEntry(name: string): boolean {
    return this.entries.has(name);
  }

  getEntryNames(): string[] {
    return Array.from(this.entries.keys());
  }

  getAllEntries(): TreeEntry[] {
    return Array.from(this.entries.values());
  }
}

/**
 * Commit: Immutable snapshot with parent references
 */
export interface CommitMetadata {
  author?: string;
  timestamp?: number;
  [key: string]: any;
}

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
    this.parentIds = [...parentIds];
    this.message = message;
    this.timestamp = metadata.timestamp ?? Date.now();
    this.metadata = { ...metadata, timestamp: this.timestamp };
    this.id = this.computeHash();
  }

  private computeHash(): string {
    const content = JSON.stringify({
      tree: this.treeId,
      parents: this.parentIds.sort(),
      message: this.message,
      metadata: this.metadata,
    });
    const hash = crypto.createHash('sha256');
    hash.update(content);
    return hash.digest('hex');
  }

  isMergeCommit(): boolean {
    return this.parentIds.length > 1;
  }
}

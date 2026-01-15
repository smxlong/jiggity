import { createHash } from 'crypto';

/**
 * Blob: Immutable content-addressed data storage
 */
export class Blob {
  readonly id: string;
  readonly content: Buffer;

  constructor(content: Buffer | string) {
    this.content = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf-8');
    this.id = this.computeId();
  }

  private computeId(): string {
    return createHash('sha256').update(this.content).digest('hex');
  }

  toString(encoding: BufferEncoding = 'utf-8'): string {
    return this.content.toString(encoding);
  }

  get size(): number {
    return this.content.length;
  }

  serialize(): Buffer {
    return this.content;
  }

  static deserialize(data: Buffer): Blob {
    return new Blob(data);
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
 * Tree: Immutable directory-like structure
 */
export class Tree {
  readonly id: string;
  readonly entries: Map<string, TreeEntry>;

  constructor(entries: TreeEntry[]) {
    this.entries = new Map(entries.map(e => [e.name, e]));
    this.id = this.computeId();
  }

  private computeId(): string {
    const sorted = Array.from(this.entries.values())
      .sort((a, b) => a.name.localeCompare(b.name));
    const content = JSON.stringify(sorted);
    return createHash('sha256').update(content).digest('hex');
  }

  get(name: string): TreeEntry | undefined {
    return this.entries.get(name);
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  list(): TreeEntry[] {
    return Array.from(this.entries.values())
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  serialize(): Buffer {
    return Buffer.from(JSON.stringify(this.list()), 'utf-8');
  }

  static deserialize(data: Buffer): Tree {
    const entries = JSON.parse(data.toString('utf-8'));
    return new Tree(entries);
  }
}

/**
 * Commit metadata
 */
export interface CommitMetadata {
  message: string;
  author?: string;
  timestamp?: Date;
  [key: string]: any;
}

/**
 * Commit: Immutable snapshot with metadata
 */
export class Commit {
  readonly id: string;
  readonly treeId: string;
  readonly parentIds: string[];
  readonly metadata: CommitMetadata;

  constructor(treeId: string, parentIds: string[], metadata: CommitMetadata) {
    this.treeId = treeId;
    this.parentIds = parentIds;
    this.metadata = {
      ...metadata,
      timestamp: metadata.timestamp || new Date(),
    };
    this.id = this.computeId();
  }

  private computeId(): string {
    const content = JSON.stringify({
      tree: this.treeId,
      parents: this.parentIds,
      metadata: this.metadata,
    });
    return createHash('sha256').update(content).digest('hex');
  }

  serialize(): Buffer {
    return Buffer.from(JSON.stringify({
      tree: this.treeId,
      parents: this.parentIds,
      metadata: this.metadata,
    }), 'utf-8');
  }

  static deserialize(data: Buffer): Commit {
    const obj = JSON.parse(data.toString('utf-8'));
    return new Commit(obj.tree, obj.parents, {
      ...obj.metadata,
      timestamp: new Date(obj.metadata.timestamp),
    });
  }
}

/**
 * Storage backend interface
 */
export interface StorageBackend {
  get(key: string): Promise<Buffer | null>;
  put(key: string, value: Buffer): Promise<void>;
  has(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  list(): Promise<string[]>;
}

/**
 * In-memory storage implementation
 */
export class MemoryStorage implements StorageBackend {
  private data = new Map<string, Buffer>();

  async get(key: string): Promise<Buffer | null> {
    return this.data.get(key) || null;
  }

  async put(key: string, value: Buffer): Promise<void> {
    this.data.set(key, value);
  }

  async has(key: string): Promise<boolean> {
    return this.data.has(key);
  }

  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }

  async list(): Promise<string[]> {
    return Array.from(this.data.keys());
  }

  clear(): void {
    this.data.clear();
  }
}

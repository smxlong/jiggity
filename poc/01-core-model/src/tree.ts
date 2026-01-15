import crypto from 'crypto';

/**
 * TreeEntry: Single entry in a tree (file or subtree)
 */
export interface TreeEntry {
  name: string;
  id: string;
  type: 'blob' | 'tree';
}

/**
 * Tree: Hierarchical structure organizing blobs and subtrees
 * - Maps names to blob/tree IDs
 * - Content-addressed by hash of its structure
 * - Immutable once created
 */
export class Tree {
  readonly id: string;
  readonly entries: Map<string, TreeEntry>;

  constructor(entries: TreeEntry[] = []) {
    this.entries = new Map();
    
    // Validate and add entries
    for (const entry of entries) {
      this.validateEntry(entry);
      this.entries.set(entry.name, entry);
    }
    
    // Compute content-addressed ID
    this.id = this.computeHash();
  }

  private validateEntry(entry: TreeEntry): void {
    // Check for invalid characters in names
    if (entry.name.includes('/')) {
      throw new Error(`Tree entry name cannot contain '/': ${entry.name}`);
    }
    if (entry.name === '' || entry.name === '.' || entry.name === '..') {
      throw new Error(`Invalid tree entry name: ${entry.name}`);
    }
    if (entry.type !== 'blob' && entry.type !== 'tree') {
      throw new Error(`Invalid entry type: ${entry.type}`);
    }
  }

  private computeHash(): string {
    // Hash based on sorted entries for deterministic ID
    const sorted = Array.from(this.entries.values()).sort((a, b) => 
      a.name.localeCompare(b.name)
    );
    
    const content = JSON.stringify(sorted);
    const hash = crypto.createHash('sha256');
    hash.update(content);
    return hash.digest('hex');
  }

  /**
   * Get entry by name
   */
  getEntry(name: string): TreeEntry | undefined {
    return this.entries.get(name);
  }

  /**
   * Check if tree has entry
   */
  hasEntry(name: string): boolean {
    return this.entries.has(name);
  }

  /**
   * Get all entry names
   */
  getEntryNames(): string[] {
    return Array.from(this.entries.keys());
  }

  /**
   * Get entries of specific type
   */
  getEntriesByType(type: 'blob' | 'tree'): TreeEntry[] {
    return Array.from(this.entries.values()).filter(e => e.type === type);
  }

  /**
   * Get all blob entries
   */
  getBlobs(): TreeEntry[] {
    return this.getEntriesByType('blob');
  }

  /**
   * Get all tree entries (subdirectories)
   */
  getTrees(): TreeEntry[] {
    return this.getEntriesByType('tree');
  }

  /**
   * Serialize tree for storage
   */
  serialize(): string {
    const entriesArray = Array.from(this.entries.values());
    return JSON.stringify({
      type: 'tree',
      id: this.id,
      entries: entriesArray,
    });
  }

  /**
   * Deserialize tree from storage
   */
  static deserialize(data: string): Tree {
    const obj = JSON.parse(data);
    if (obj.type !== 'tree') {
      throw new Error(`Expected type 'tree', got '${obj.type}'`);
    }
    
    const tree = new Tree(obj.entries);
    
    // Verify hash matches
    if (tree.id !== obj.id) {
      throw new Error(`Hash mismatch: expected ${obj.id}, got ${tree.id}`);
    }
    
    return tree;
  }

  /**
   * Builder pattern for creating trees
   */
  static builder(): TreeBuilder {
    return new TreeBuilder();
  }
}

/**
 * TreeBuilder: Fluent API for building trees
 */
export class TreeBuilder {
  private entries: TreeEntry[] = [];

  addBlob(name: string, blobId: string): this {
    this.entries.push({ name, id: blobId, type: 'blob' });
    return this;
  }

  addTree(name: string, treeId: string): this {
    this.entries.push({ name, id: treeId, type: 'tree' });
    return this;
  }

  addEntry(entry: TreeEntry): this {
    this.entries.push(entry);
    return this;
  }

  build(): Tree {
    return new Tree(this.entries);
  }
}

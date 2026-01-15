import { SHA256Hash } from './types.js';
import { computeHash, assertSHA256Hash } from './hash.js';

/**
 * Mode indicates entry type and permissions.
 * Simplified from Git's octal modes.
 */
export enum TreeEntryMode {
  File = '100644',       // Regular file
  Executable = '100755', // Executable file
  Directory = '040000',  // Directory (points to Tree)
}

/**
 * An entry in a Tree, representing a file or subdirectory.
 */
export interface TreeEntry {
  readonly name: string;        // File or directory name (not a path)
  readonly mode: TreeEntryMode; // Unix-style permissions + type
  readonly hash: SHA256Hash;    // Hash of the Blob or Tree
}

/**
 * A Tree represents a directory containing files and subdirectories.
 * Trees are immutable and content-addressed.
 */
export interface Tree {
  readonly type: 'tree';
  readonly entries: ReadonlyArray<TreeEntry>;
  readonly hash: SHA256Hash;
}

/**
 * Validates a TreeEntry.
 * @throws Error if entry is invalid
 */
function validateTreeEntry(entry: TreeEntry): void {
  if (!entry.name || typeof entry.name !== 'string') {
    throw new Error('TreeEntry name must be a non-empty string');
  }

  if (entry.name.includes('/') || entry.name.includes('\\')) {
    throw new Error('TreeEntry name cannot contain path separators');
  }

  if (entry.name === '.' || entry.name === '..') {
    throw new Error('TreeEntry name cannot be . or ..');
  }

  if (!Object.values(TreeEntryMode).includes(entry.mode)) {
    throw new Error(`Invalid TreeEntry mode: ${entry.mode}`);
  }

  assertSHA256Hash(entry.hash);
}

/**
 * Create a new Tree from entries.
 * Entries are automatically sorted by name for canonical ordering.
 * 
 * @param entries - Array of tree entries
 * @returns Immutable Tree object
 * @throws Error if entries are invalid or contain duplicates
 */
export function createTree(entries: TreeEntry[]): Tree {
  if (!Array.isArray(entries)) {
    throw new Error('Tree entries must be an array');
  }

  // Validate and check for duplicates
  const names = new Set<string>();
  for (const entry of entries) {
    validateTreeEntry(entry);
    
    if (names.has(entry.name)) {
      throw new Error(`Duplicate entry name: ${entry.name}`);
    }
    names.add(entry.name);
  }

  // Sort entries by name for canonical serialization
  const sortedEntries = [...entries].sort((a, b) => 
    a.name.localeCompare(b.name)
  );

  // Serialize tree for hashing (without hash field)
  const serialized = JSON.stringify({
    type: 'tree',
    entries: sortedEntries,
  });

  const hash = computeHash(serialized);

  const tree: Tree = {
    type: 'tree',
    entries: Object.freeze(sortedEntries),
    hash,
  };

  return Object.freeze(tree);
}

/**
 * Serialize a Tree to JSON string.
 * The serialization excludes the hash field since hash is computed FROM serialization.
 * 
 * @param tree - Tree to serialize
 * @returns JSON string representation
 */
export function serializeTree(tree: Tree): string {
  return JSON.stringify({
    type: tree.type,
    entries: tree.entries,
  });
}

/**
 * Deserialize a Tree from JSON string.
 * 
 * @param data - Serialized tree data
 * @returns Tree object with recomputed hash
 * @throws Error if data is invalid
 */
export function deserializeTree(data: string): Tree {
  const obj = JSON.parse(data);

  if (obj.type !== 'tree') {
    throw new Error(`Expected type 'tree', got '${obj.type}'`);
  }

  if (!Array.isArray(obj.entries)) {
    throw new Error('Tree entries must be an array');
  }

  // Recreate tree to recompute hash and ensure immutability
  return createTree(obj.entries);
}

/**
 * Helper to find an entry in a tree by name.
 * 
 * @param tree - Tree to search
 * @param name - Entry name to find
 * @returns TreeEntry if found, undefined otherwise
 */
export function findEntry(tree: Tree, name: string): TreeEntry | undefined {
  return tree.entries.find(e => e.name === name);
}

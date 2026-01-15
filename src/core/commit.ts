import { SHA256Hash } from './types.js';
import { computeHash, assertSHA256Hash } from './hash.js';

/**
 * Commit author/committer information.
 */
export interface CommitIdentity {
  readonly name: string;
  readonly email: string;
  readonly timestamp: number; // Unix timestamp in milliseconds
}

/**
 * A Commit represents a snapshot of the repository at a point in time.
 * Commits are immutable and content-addressed.
 */
export interface Commit {
  readonly type: 'commit';
  readonly tree: SHA256Hash;            // Root tree of this commit
  readonly parents: ReadonlyArray<SHA256Hash>; // Parent commit(s)
  readonly author: CommitIdentity;
  readonly committer: CommitIdentity;
  readonly message: string;
  readonly metadata?: Record<string, unknown>; // Extensible metadata
  readonly hash: SHA256Hash;
}

/**
 * Options for creating a commit.
 */
export interface CreateCommitOptions {
  tree: SHA256Hash;
  parents: SHA256Hash[];
  author: CommitIdentity;
  committer?: CommitIdentity; // Defaults to author if omitted
  message: string;
  metadata?: Record<string, unknown>;
}

/**
 * Validates commit identity.
 * @throws Error if identity is invalid
 */
function validateCommitIdentity(identity: CommitIdentity): void {
  if (!identity.name || typeof identity.name !== 'string') {
    throw new Error('Commit identity name must be a non-empty string');
  }

  if (!identity.email || typeof identity.email !== 'string') {
    throw new Error('Commit identity email must be a non-empty string');
  }

  // Basic email validation
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email)) {
    throw new Error(`Invalid email format: ${identity.email}`);
  }

  if (typeof identity.timestamp !== 'number' || identity.timestamp < 0) {
    throw new Error('Commit identity timestamp must be a positive number');
  }
}

/**
 * Create a new Commit.
 * 
 * @param options - Commit creation options
 * @returns Immutable Commit object
 * @throws Error if options are invalid
 */
export function createCommit(options: CreateCommitOptions): Commit {
  // Validate tree hash
  assertSHA256Hash(options.tree);
  
  // Validate parents array
  if (!Array.isArray(options.parents)) {
    throw new Error('Commit parents must be an array');
  }
  
  for (const parent of options.parents) {
    assertSHA256Hash(parent);
  }

  // Validate author
  validateCommitIdentity(options.author);
  
  // Validate or default committer
  const committer = options.committer ?? options.author;
  validateCommitIdentity(committer);

  // Validate message
  if (typeof options.message !== 'string' || !options.message.trim()) {
    throw new Error('Commit message must be a non-empty string');
  }

  // Canonical serialization (sorted parents)
  const sortedParents = [...options.parents].sort();
  
  const serialized = JSON.stringify({
    type: 'commit',
    tree: options.tree,
    parents: sortedParents,
    author: options.author,
    committer,
    message: options.message,
    ...(options.metadata && { metadata: options.metadata }),
  });

  const hash = computeHash(serialized);

  const commit: Commit = {
    type: 'commit',
    tree: options.tree,
    parents: Object.freeze(sortedParents),
    author: Object.freeze(options.author),
    committer: Object.freeze(committer),
    message: options.message,
    ...(options.metadata && { metadata: Object.freeze(options.metadata) }),
    hash,
  };

  return Object.freeze(commit);
}

/**
 * Serialize a Commit to JSON string.
 * The serialization excludes the hash field since hash is computed FROM serialization.
 * 
 * @param commit - Commit to serialize
 * @returns JSON string representation
 */
export function serializeCommit(commit: Commit): string {
  return JSON.stringify({
    type: commit.type,
    tree: commit.tree,
    parents: commit.parents,
    author: commit.author,
    committer: commit.committer,
    message: commit.message,
    ...(commit.metadata && { metadata: commit.metadata }),
  });
}

/**
 * Deserialize a Commit from JSON string.
 * 
 * @param data - Serialized commit data
 * @returns Commit object with recomputed hash
 * @throws Error if data is invalid
 */
export function deserializeCommit(data: string): Commit {
  const obj = JSON.parse(data);

  if (obj.type !== 'commit') {
    throw new Error(`Expected type 'commit', got '${obj.type}'`);
  }

  // Recreate commit to recompute hash and ensure immutability
  return createCommit({
    tree: obj.tree,
    parents: obj.parents,
    author: obj.author,
    committer: obj.committer,
    message: obj.message,
    metadata: obj.metadata,
  });
}

# Jigitty API Reference

## Core Concepts

### Repository
The main entry point for version control operations. Manages commits, branches, files, and history.

### Commit
An immutable snapshot of the file tree with metadata (message, author, timestamp, custom fields).

### Branch
A named pointer to a commit that moves forward with new commits.

### Tag
A named immutable pointer to a specific commit (like a release version).

### Working Directory
The staging area where file changes are prepared before committing.

---

## Initialization

### `Jigitty.init(options?): Promise<Repository>`

Initialize a new repository.

**Parameters:**
- `options.storage?: StorageBackend` - Custom storage backend (default: in-memory)
- `options.defaultBranch?: string` - Name of default branch (default: 'main')

**Returns:** Initialized Repository instance

**Example:**
```typescript
import { Jigitty } from '@jigitty/api-design';

// Simple initialization
const repo = await Jigitty.init();

// With custom branch
const repo2 = await Jigitty.init({ defaultBranch: 'develop' });
```

### `Jigitty.open(storage): Promise<Repository>`

Open an existing repository from storage.

**Parameters:**
- `storage: StorageBackend` - Storage backend containing repository data

**Returns:** Repository instance

---

## File Operations

### `writeFile(path: string, content: string | Buffer): Promise<void>`

Write a file to the working directory. File is automatically staged for commit.

**Parameters:**
- `path: string` - File path (supports nested directories)
- `content: string | Buffer` - File content

**Example:**
```typescript
await repo.writeFile('README.md', '# My Project');
await repo.writeFile('src/index.ts', 'export {}');
await repo.writeFile('data.json', JSON.stringify({ version: 1 }));
```

### `readFile(path: string, ref?: string): Promise<string | null>`

Read a file from the repository.

**Parameters:**
- `path: string` - File path
- `ref?: string` - Commit ID, branch name, tag, or 'HEAD' (default: current HEAD)

**Returns:** File content as string, or null if file doesn't exist

**Example:**
```typescript
// Read current version
const content = await repo.readFile('README.md');

// Read from specific commit
const oldContent = await repo.readFile('README.md', commitId);

// Read from tag
const v1Content = await repo.readFile('README.md', 'v1.0.0');

// Read from branch
const featureContent = await repo.readFile('README.md', 'feature-branch');
```

### `deleteFile(path: string): Promise<void>`

Delete a file from the working directory. Deletion is automatically staged.

**Parameters:**
- `path: string` - File path

**Example:**
```typescript
await repo.deleteFile('temp.txt');
```

### `listFiles(ref?: string): Promise<string[]>`

List all files in the repository.

**Parameters:**
- `ref?: string` - Commit ID, branch name, tag, or 'HEAD' (default: current HEAD)

**Returns:** Array of file paths (sorted)

**Example:**
```typescript
const files = await repo.listFiles();
console.log(files); // ['README.md', 'src/index.ts', 'package.json']

// List files from specific version
const oldFiles = await repo.listFiles('v1.0.0');
```

---

## Commit Operations

### `commit(options: CommitOptions): Promise<string>`

Create a commit with all staged changes.

**Parameters:**
- `options.message: string` - Commit message (required)
- `options.author?: string` - Author name
- `options.[key: string]: any` - Any custom metadata fields

**Returns:** Commit ID (SHA-256 hash)

**Throws:** Error if no changes are staged

**Example:**
```typescript
// Simple commit
const commitId = await repo.commit({ message: 'Add feature' });

// With metadata
const commitId2 = await repo.commit({
  message: 'Generate shader',
  author: 'AI Generator',
  prompt: 'Create sparkly effect',
  model: 'gpt-4',
  timestamp: new Date(),
});
```

### `log(options?: LogOptions): Promise<LogEntry[]>`

Get commit history.

**Parameters:**
- `options.limit?: number` - Maximum entries to return (default: 50)
- `options.ref?: string` - Starting commit (default: 'HEAD')

**Returns:** Array of log entries (most recent first)

**LogEntry fields:**
- `id: string` - Commit ID
- `treeId: string` - Tree ID
- `parentIds: string[]` - Parent commit IDs
- `metadata: CommitMetadata` - Commit metadata

**Example:**
```typescript
// Get recent history
const history = await repo.log({ limit: 10 });

for (const entry of history) {
  console.log(`${entry.id.substring(0, 8)} ${entry.metadata.message}`);
  console.log(`  Author: ${entry.metadata.author}`);
  console.log(`  Date: ${entry.metadata.timestamp}`);
}

// Get history from specific commit
const oldHistory = await repo.log({ ref: 'v1.0.0', limit: 5 });
```

---

## Branch Operations

### `branch(name: string, ref?: string): Promise<void>`

Create a new branch.

**Parameters:**
- `name: string` - Branch name
- `ref?: string` - Commit to branch from (default: current HEAD)

**Throws:** Error if branch already exists

**Example:**
```typescript
// Create branch from HEAD
await repo.branch('feature-1');

// Create branch from specific commit
await repo.branch('hotfix', commitId);

// Create branch from tag
await repo.branch('release-2', 'v1.0.0');
```

### `checkout(ref: string): Promise<void>`

Switch to a branch or commit.

**Parameters:**
- `ref: string` - Branch name, commit ID, or tag

**Throws:** Error if ref doesn't exist or there are uncommitted changes

**Example:**
```typescript
// Switch to branch
await repo.checkout('feature-1');

// Checkout specific commit (detached HEAD)
await repo.checkout(commitId);

// Checkout tag
await repo.checkout('v1.0.0');
```

### `branches(): Promise<BranchInfo[]>`

List all branches.

**Returns:** Array of branch information

**BranchInfo fields:**
- `name: string` - Branch name
- `commitId: string` - Current commit ID
- `current: boolean` - Whether this is the current branch

**Example:**
```typescript
const branches = await repo.branches();

for (const branch of branches) {
  const marker = branch.current ? '* ' : '  ';
  console.log(`${marker}${branch.name}`);
}
```

### `deleteBranch(name: string): Promise<void>`

Delete a branch.

**Parameters:**
- `name: string` - Branch name

**Throws:** Error if trying to delete current branch

**Example:**
```typescript
await repo.deleteBranch('old-feature');
```

---

## Merge Operations

### `merge(branchName: string, options?: MergeOptions): Promise<MergeResult>`

Merge another branch into current branch.

**Parameters:**
- `branchName: string` - Branch to merge
- `options.message?: string` - Custom merge commit message
- `options.author?: string` - Merge commit author
- `options.strategy?: 'ours' | 'theirs' | 'auto'` - Merge strategy (default: 'auto')

**Returns:** Merge result object

**MergeResult fields:**
- `success: boolean` - Whether merge succeeded
- `commitId?: string` - Merge commit ID (if successful)
- `conflicts?: string[]` - Conflicting file paths (if failed)
- `message?: string` - Result message

**Example:**
```typescript
// Simple merge
const result = await repo.merge('feature-branch');

if (result.success) {
  console.log('Merge successful!');
  console.log(`Commit: ${result.commitId}`);
} else {
  console.log('Merge failed:', result.message);
  console.log('Conflicts:', result.conflicts);
}

// Custom merge commit
const result2 = await repo.merge('feature', {
  message: 'Merge awesome feature',
  author: 'Developer',
});
```

---

## Status & Diff

### `status(): Map<string, FileStatus>`

Get working directory status.

**Returns:** Map of file paths to their status

**FileStatus values:**
- `'added'` - New file staged
- `'modified'` - Existing file modified
- `'deleted'` - File deleted
- `'unmodified'` - No changes

**Example:**
```typescript
const status = repo.status();

for (const [path, fileStatus] of status) {
  console.log(`${fileStatus.padEnd(10)} ${path}`);
}
```

### `diff(from: string, to: string): Promise<DiffEntry[]>`

Compare two commits/branches/tags.

**Parameters:**
- `from: string` - Source ref
- `to: string` - Target ref

**Returns:** Array of differences

**DiffEntry fields:**
- `path: string` - File path
- `type: 'added' | 'modified' | 'deleted'` - Change type
- `oldContent?: string` - Original content (for modified/deleted)
- `newContent?: string` - New content (for added/modified)

**Example:**
```typescript
const diffs = await repo.diff('v1.0.0', 'v2.0.0');

for (const diff of diffs) {
  console.log(`${diff.type.toUpperCase()}: ${diff.path}`);
  
  if (diff.type === 'modified') {
    console.log(`  Old: ${diff.oldContent?.length} bytes`);
    console.log(`  New: ${diff.newContent?.length} bytes`);
  }
}
```

---

## Tag Operations

### `tag(name: string, ref?: string): Promise<void>`

Create a tag.

**Parameters:**
- `name: string` - Tag name
- `ref?: string` - Commit to tag (default: current HEAD)

**Throws:** Error if tag already exists

**Example:**
```typescript
// Tag current commit
await repo.tag('v1.0.0');

// Tag specific commit
await repo.tag('release-candidate', commitId);
```

### `tags(): Promise<TagInfo[]>`

List all tags.

**Returns:** Array of tag information

**TagInfo fields:**
- `name: string` - Tag name
- `commitId: string` - Tagged commit ID

**Example:**
```typescript
const tags = await repo.tags();

for (const tag of tags) {
  console.log(`${tag.name} -> ${tag.commitId.substring(0, 8)}`);
}
```

### `deleteTag(name: string): Promise<void>`

Delete a tag.

**Parameters:**
- `name: string` - Tag name

**Example:**
```typescript
await repo.deleteTag('old-release');
```

---

## Advanced Topics

### Custom Metadata

Commits can store arbitrary metadata:

```typescript
await repo.commit({
  message: 'AI generated code',
  
  // Standard fields
  author: 'AI Assistant',
  timestamp: new Date(),
  
  // Custom fields
  prompt: 'Create a sparkly particle effect',
  model: 'gpt-4',
  temperature: 0.7,
  generationTime: 1234,
  quality: 'high',
  tags: ['ai-generated', 'shader', 'experimental'],
  
  // Nested objects
  parameters: {
    speed: 1.0,
    intensity: 0.8,
    color: '#ff00ff',
  },
});
```

Access custom metadata in history:

```typescript
const history = await repo.log({ limit: 1 });
const commit = history[0];

console.log('Prompt:', commit.metadata.prompt);
console.log('Model:', commit.metadata.model);
console.log('Tags:', commit.metadata.tags);
console.log('Parameters:', commit.metadata.parameters);
```

### Reference Resolution

Many operations accept flexible ref arguments:

- **Commit ID**: Full SHA-256 hash (64 hex characters)
- **Branch name**: `'main'`, `'feature-branch'`
- **Tag name**: `'v1.0.0'`, `'release'`
- **HEAD**: Current commit

```typescript
// All of these work:
await repo.readFile('file.txt', commitId);
await repo.readFile('file.txt', 'main');
await repo.readFile('file.txt', 'v1.0.0');
await repo.readFile('file.txt', 'HEAD');
await repo.readFile('file.txt'); // Defaults to HEAD
```

### Working with Binary Data

Files can be stored as strings or buffers:

```typescript
// Text files
await repo.writeFile('text.txt', 'Hello, World!');

// Binary data
const buffer = Buffer.from([0x89, 0x50, 0x4E, 0x47]);
await repo.writeFile('image.png', buffer);

// JSON data
await repo.writeFile('data.json', JSON.stringify({ key: 'value' }, null, 2));
```

### Custom Storage Backend

Implement the `StorageBackend` interface for custom storage:

```typescript
interface StorageBackend {
  get(key: string): Promise<Buffer | null>;
  put(key: string, value: Buffer): Promise<void>;
  has(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  list(): Promise<string[]>;
}

// Example: IndexedDB storage for browser
class IndexedDBStorage implements StorageBackend {
  async get(key: string): Promise<Buffer | null> {
    // Implementation
  }
  
  async put(key: string, value: Buffer): Promise<void> {
    // Implementation
  }
  
  // ... other methods
}

const repo = await Jigitty.init({
  storage: new IndexedDBStorage(),
});
```

---

## TypeScript Types

### Exports

```typescript
// Main API
export { Jigitty, Repository }

// Types
export type { 
  RepositoryOptions,
  CommitOptions,
  LogEntry,
  LogOptions,
  DiffEntry,
  MergeOptions,
  MergeResult,
  FileStatus,
}

// Primitives
export { Blob, Tree, Commit }
export type { 
  TreeEntry,
  CommitMetadata,
  StorageBackend,
}

// Utilities
export { MemoryStorage, RefManager, WorkingDirectory }
```

### Type-Safe Metadata

Extend `CommitMetadata` for custom fields:

```typescript
interface AIGenerationMetadata extends CommitMetadata {
  prompt: string;
  model: string;
  temperature?: number;
  generationTime?: number;
}

const commitId = await repo.commit({
  message: 'Generate code',
  prompt: 'Create function',
  model: 'gpt-4',
  temperature: 0.7,
} as AIGenerationMetadata);
```

---

## Best Practices

### 1. Commit Early and Often

```typescript
// Good: Small, focused commits
await repo.writeFile('feature.ts', code);
await repo.commit({ message: 'Add feature skeleton' });

await repo.writeFile('feature.ts', improvedCode);
await repo.commit({ message: 'Implement feature logic' });

await repo.writeFile('feature.test.ts', tests);
await repo.commit({ message: 'Add tests' });
```

### 2. Use Branches for Experiments

```typescript
// Try different approaches in branches
await repo.branch('approach-1');
await repo.branch('approach-2');

await repo.checkout('approach-1');
// ... implement approach 1 ...

await repo.checkout('main');
await repo.checkout('approach-2');
// ... implement approach 2 ...

// Merge the winner
await repo.checkout('main');
await repo.merge('approach-1');
```

### 3. Tag Important Versions

```typescript
// Tag releases
await repo.tag('v1.0.0');
await repo.tag('production-2024-01-15');

// Tag milestones
await repo.tag('demo-ready');
await repo.tag('before-refactor');
```

### 4. Use Descriptive Commit Messages

```typescript
// Good commit messages
await repo.commit({ 
  message: 'Add user authentication',
  author: 'Developer',
  issue: '#123',
});

await repo.commit({
  message: 'Fix memory leak in image processing',
  author: 'Developer',
  bugfix: true,
  severity: 'high',
});
```

### 5. Check Status Before Operations

```typescript
// Check for uncommitted changes
const status = repo.status();
if (status.size > 0) {
  console.log('Uncommitted changes:');
  for (const [path, fileStatus] of status) {
    console.log(`  ${fileStatus} ${path}`);
  }
  
  // Decide: commit or discard
}

await repo.checkout('other-branch');
```

### 6. Handle Merge Conflicts Gracefully

```typescript
const result = await repo.merge('feature');

if (!result.success && result.conflicts) {
  console.log('Merge conflicts detected:');
  for (const path of result.conflicts) {
    console.log(`  ${path}`);
    
    // Read both versions
    const ours = await repo.readFile(path, 'HEAD');
    const theirs = await repo.readFile(path, 'feature');
    
    // Resolve manually
    const resolved = manuallyResolve(ours, theirs);
    await repo.writeFile(path, resolved);
  }
  
  // Complete merge
  await repo.commit({ message: 'Resolve merge conflicts' });
}
```

---

## Examples

See [examples/visual-effects-generator.ts](../examples/visual-effects-generator.ts) for a complete real-world example of using Jigitty for AI-driven shader generation with branching, merging, and history tracking.

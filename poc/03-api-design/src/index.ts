// Export all public APIs
export { Repository, RepositoryOptions, CommitOptions, LogEntry, LogOptions, DiffEntry, MergeOptions, MergeResult } from './repository.js';
export { Blob, Tree, TreeEntry, Commit, CommitMetadata, StorageBackend, MemoryStorage } from './primitives.js';
export { RefManager, Ref, RefType } from './refs.js';
export { WorkingDirectory, FileStatus, WorkingFile } from './working-directory.js';

// Convenience namespace
import { Repository } from './repository.js';

export const Jigitty = {
  init: Repository.init,
  open: Repository.open,
};

// Core primitives
export { Blob, Tree, TreeEntry, Commit, CommitMetadata } from './primitives.js';

// Merge engine
export { Repository, MergeEngine } from './merge.js';

// Conflicts
export {
  Conflict,
  ConflictType,
  ConflictMarker,
  MergeResult,
  MergeStats,
} from './conflicts.js';

// Diff utilities
export {
  DiffEngine,
  DiffType,
  Change,
  FileDiff,
  TreeDiff,
} from './diff.js';

// Merge strategies
export { MergeStrategy, MergeStrategyResult } from './strategies/text.js';
export { TextMergeStrategy } from './strategies/text.js';
export { JSONMergeStrategy } from './strategies/json.js';
export { CodeMergeStrategy } from './strategies/code.js';

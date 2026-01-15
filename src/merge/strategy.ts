/**
 * Merge Strategy Interface
 * 
 * Defines the contract for all merge strategies.
 * Strategies are stateless and pure.
 */

import { MergeResult } from './types.js';

/**
 * Interface for all merge strategies.
 * 
 * Implementations must be:
 * - Stateless: No internal state between invocations
 * - Pure: Same inputs always produce same outputs
 * - Thread-safe: Can be called concurrently
 */
export interface MergeStrategy {
  /**
   * Unique name of the merge strategy.
   * Used for registration and conflict attribution.
   */
  readonly name: string;

  /**
   * Human-readable description of the strategy.
   */
  readonly description: string;

  /**
   * Check if this strategy can handle the given content.
   * 
   * @param path - File path (for extension-based detection)
   * @param content - File content (for content-based detection)
   * @returns true if strategy can handle this content
   */
  canHandle(path: string, content: string): boolean;

  /**
   * Perform a three-way merge.
   * 
   * @param base - Common ancestor content (null if newly added)
   * @param ours - Our branch content (null if deleted)
   * @param theirs - Their branch content (null if deleted)
   * @param path - File path (for context in conflicts)
   * @returns Merge result (success with content, or conflicts)
   */
  merge(
    base: string | null,
    ours: string | null,
    theirs: string | null,
    path: string
  ): MergeResult;

  /**
   * Optional: Validate merged content.
   * Useful for strategies that produce structured output (e.g., JSON).
   * 
   * @param content - Merged content to validate
   * @returns true if valid, error message string if invalid
   */
  validate?(content: string): true | string;
}

import { Conflict, ConflictType } from '../conflicts.js';
import { MergeStrategy, MergeStrategyResult } from './text.js';

/**
 * CodeMergeStrategy: Syntax-aware code merging
 * 
 * This strategy attempts to preserve code structure and syntax
 * while merging changes. It's more conservative than text merge
 * to avoid creating invalid code.
 */
export class CodeMergeStrategy implements MergeStrategy {
  name = 'code-merge';

  private readonly codeExtensions = [
    '.js', '.ts', '.jsx', '.tsx',
    '.py', '.java', '.cpp', '.c', '.h',
    '.go', '.rs', '.rb', '.php',
    '.glsl', '.hlsl', '.shader',
  ];

  canHandle(path: string, contentType: string): boolean {
    return contentType === 'code' || 
           this.codeExtensions.some(ext => path.endsWith(ext));
  }

  merge(
    path: string,
    base: string | undefined,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    if (base === undefined) {
      return this.twoWayMerge(path, ours, theirs);
    }

    return this.threeWayMerge(path, base, ours, theirs);
  }

  private twoWayMerge(path: string, ours: string, theirs: string): MergeStrategyResult {
    if (ours === theirs) {
      return { success: true, merged: ours };
    }

    return {
      success: false,
      conflict: new Conflict(
        ConflictType.ADD_ADD,
        path,
        ours,
        theirs,
        undefined,
        'Both sides added different code'
      ),
    };
  }

  private threeWayMerge(
    path: string,
    base: string,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    // Fast paths
    if (ours === theirs) {
      return { success: true, merged: ours };
    }
    
    if (ours === base) {
      return { success: true, merged: theirs };
    }
    
    if (theirs === base) {
      return { success: true, merged: ours };
    }

    // Try function-level merge for JavaScript/TypeScript
    if (path.endsWith('.js') || path.endsWith('.ts') || 
        path.endsWith('.jsx') || path.endsWith('.tsx')) {
      const result = this.mergeFunctions(base, ours, theirs);
      if (result.success) {
        return result;
      }
    }

    // Try block-level merge
    const blockResult = this.mergeBlocks(base, ours, theirs);
    if (blockResult.success) {
      return blockResult;
    }

    // Fall back to line-based merge with conflict detection
    const lineResult = this.mergeCodeLines(path, base, ours, theirs);
    return lineResult;
  }

  /**
   * Function-level merge: detect and merge at function boundaries
   */
  private mergeFunctions(
    base: string,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    // Extract functions from each version
    const baseFuncs = this.extractFunctions(base);
    const ourFuncs = this.extractFunctions(ours);
    const theirFuncs = this.extractFunctions(theirs);

    // Check if functions can be merged
    const conflicts: string[] = [];
    const merged: string[] = [];

    // Simple heuristic: if function names are same but bodies differ, it's a conflict
    const allFuncNames = new Set([
      ...baseFuncs.keys(),
      ...ourFuncs.keys(),
      ...theirFuncs.keys(),
    ]);

    for (const name of allFuncNames) {
      const baseFunc = baseFuncs.get(name);
      const ourFunc = ourFuncs.get(name);
      const theirFunc = theirFuncs.get(name);

      if (ourFunc && theirFunc) {
        if (ourFunc === theirFunc) {
          merged.push(ourFunc);
        } else if (baseFunc && ourFunc === baseFunc) {
          merged.push(theirFunc);
        } else if (baseFunc && theirFunc === baseFunc) {
          merged.push(ourFunc);
        } else {
          // Both modified the same function
          conflicts.push(name);
        }
      } else if (ourFunc) {
        merged.push(ourFunc);
      } else if (theirFunc) {
        merged.push(theirFunc);
      }
    }

    if (conflicts.length > 0) {
      return { success: false };
    }

    return { success: true, merged: merged.join('\n\n') };
  }

  /**
   * Extract functions from code (simple regex-based)
   */
  private extractFunctions(code: string): Map<string, string> {
    const functions = new Map<string, string>();
    
    // Simple function detection (not perfect, but good for POC)
    const functionRegex = /(?:function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:function|\([^)]*\)\s*=>))/g;
    
    let match;
    while ((match = functionRegex.exec(code)) !== null) {
      const name = match[1] || match[2];
      // Try to extract the whole function body (simplified)
      const start = match.index;
      const end = this.findFunctionEnd(code, start);
      functions.set(name, code.substring(start, end));
    }
    
    return functions;
  }

  private findFunctionEnd(code: string, start: number): number {
    // Find matching closing brace (simplified)
    let depth = 0;
    let inFunction = false;
    
    for (let i = start; i < code.length; i++) {
      if (code[i] === '{') {
        inFunction = true;
        depth++;
      } else if (code[i] === '}') {
        depth--;
        if (inFunction && depth === 0) {
          return i + 1;
        }
      }
    }
    
    return code.length;
  }

  /**
   * Block-level merge: merge code by blocks (separated by blank lines)
   */
  private mergeBlocks(
    base: string,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    const baseBlocks = this.splitIntoBlocks(base);
    const ourBlocks = this.splitIntoBlocks(ours);
    const theirBlocks = this.splitIntoBlocks(theirs);

    // If block structure is the same, try merging
    if (baseBlocks.length === ourBlocks.length && baseBlocks.length === theirBlocks.length) {
      const merged: string[] = [];
      let hasConflict = false;

      for (let i = 0; i < baseBlocks.length; i++) {
        if (ourBlocks[i] === theirBlocks[i]) {
          merged.push(ourBlocks[i]);
        } else if (ourBlocks[i] === baseBlocks[i]) {
          merged.push(theirBlocks[i]);
        } else if (theirBlocks[i] === baseBlocks[i]) {
          merged.push(ourBlocks[i]);
        } else {
          hasConflict = true;
          break;
        }
      }

      if (!hasConflict) {
        return { success: true, merged: merged.join('\n\n') };
      }
    }

    return { success: false };
  }

  private splitIntoBlocks(code: string): string[] {
    // Split by double newlines (blank lines)
    return code.split(/\n\s*\n/).filter(block => block.trim().length > 0);
  }

  /**
   * Line-based merge with conflict detection
   */
  private mergeCodeLines(
    path: string,
    base: string,
    ours: string,
    theirs: string
  ): MergeStrategyResult {
    const baseLines = base.split('\n');
    const ourLines = ours.split('\n');
    const theirLines = theirs.split('\n');

    const result: string[] = [];
    let hasConflict = false;

    // Use longest common subsequence to find unchanged regions
    const { merged, conflicts } = this.lcsmerge(baseLines, ourLines, theirLines);

    if (conflicts > 0) {
      return {
        success: false,
        conflict: Conflict.createTextConflict(path, base, ours, theirs),
      };
    }

    return { success: true, merged: merged.join('\n') };
  }

  /**
   * LCS-based merge (simplified)
   */
  private lcsmerge(
    base: string[],
    ours: string[],
    theirs: string[]
  ): { merged: string[]; conflicts: number } {
    const merged: string[] = [];
    let conflicts = 0;

    // Simplified merge logic
    const maxLen = Math.max(base.length, ours.length, theirs.length);
    
    for (let i = 0; i < maxLen; i++) {
      const baseLine = base[i];
      const ourLine = ours[i];
      const theirLine = theirs[i];

      if (ourLine === theirLine || ourLine === baseLine) {
        merged.push(ourLine || theirLine || '');
      } else if (theirLine === baseLine) {
        merged.push(ourLine || '');
      } else if (ourLine !== undefined && theirLine !== undefined) {
        conflicts++;
        break;
      }
    }

    return { merged, conflicts };
  }
}

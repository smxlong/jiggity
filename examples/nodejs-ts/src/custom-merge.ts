/**
 * Custom merge strategy for GLSL shader code.
 * 
 * This demonstrates how to implement a domain-specific merge strategy
 * that understands the structure of GLSL shaders and can merge them
 * more intelligently than line-based merging.
 * 
 * Features:
 * - Preserves shader structure (version, precision, uniforms, functions)
 * - Merges uniform declarations without conflicts
 * - Combines function definitions intelligently
 * - Handles main() function specially
 * - Validates syntax after merge
 */

// TODO: Import from 'jigitty' once implemented
/*
import type {
  MergeStrategy,
  MergeContext,
  MergeResult,
  MergeConflict
} from 'jigitty';
*/

import type { ParsedShader, UniformDeclaration, VaryingDeclaration, FunctionDefinition } from './types.js';
import { parseShader, serializeShader } from './utils.js';
import { validateShader } from './shader-validator.js';

/**
 * Merge strategy interface (will come from Jigitty)
 */
interface MergeStrategy {
  readonly name: string;
  readonly filePatterns: string[];
  merge(context: MergeContext): Promise<MergeResult>;
}

interface MergeContext {
  path: string;
  base: string | null;
  ours: string;
  theirs: string;
}

interface MergeResult {
  success: boolean;
  merged?: string;
  conflict?: MergeConflict;
}

interface MergeConflict {
  path: string;
  base: string | null;
  ours: string;
  theirs: string;
  reason: string;
}

/**
 * GLSL shader merge strategy.
 * 
 * Implements semantic merging for GLSL fragment/vertex shaders.
 */
export class ShaderMergeStrategy implements MergeStrategy {
  readonly name = 'shader-glsl';
  
  /**
   * File patterns this strategy applies to.
   */
  readonly filePatterns = [
    '*.glsl',
    '*.frag',
    '*.vert',
    '*.fs',
    '*.vs'
  ];

  /**
   * Merge two shader versions with a common base.
   */
  async merge(context: MergeContext): Promise<MergeResult> {
    try {
      // Parse all three versions
      const baseShader = context.base ? parseShader(context.base) : null;
      const oursShader = parseShader(context.ours);
      const theirsShader = parseShader(context.theirs);

      // Merge the parsed structures
      const merged = this.mergeShaderStructures(baseShader, oursShader, theirsShader);

      // Serialize back to GLSL
      const mergedCode = serializeShader(merged);

      // Validate the merged shader
      const validation = await validateShader(mergedCode);
      
      if (!validation.valid) {
        // Merge produced invalid shader - treat as conflict
        return {
          success: false,
          conflict: {
            path: context.path,
            base: context.base,
            ours: context.ours,
            theirs: context.theirs,
            reason: `Merged shader failed validation: ${validation.errors[0]?.message || 'Unknown error'}`
          }
        };
      }

      return {
        success: true,
        merged: mergedCode
      };

    } catch (error) {
      // Parsing or merging failed - fall back to conflict
      return {
        success: false,
        conflict: {
          path: context.path,
          base: context.base,
          ours: context.ours,
          theirs: context.theirs,
          reason: error instanceof Error ? error.message : 'Unknown merge error'
        }
      };
    }
  }

  /**
   * Merge parsed shader structures.
   */
  private mergeShaderStructures(
    base: ParsedShader | null,
    ours: ParsedShader,
    theirs: ParsedShader
  ): ParsedShader {
    return {
      // Use newer version directive
      version: this.mergeVersion(base?.version, ours.version, theirs.version),
      
      // Union of precision qualifiers
      precision: this.mergePrecision(
        base?.precision || [],
        ours.precision,
        theirs.precision
      ),
      
      // Merge uniform declarations
      uniforms: this.mergeUniforms(
        base?.uniforms || [],
        ours.uniforms,
        theirs.uniforms
      ),
      
      // Merge varyings
      varyings: this.mergeVaryings(
        base?.varyings || [],
        ours.varyings,
        theirs.varyings
      ),
      
      // Merge functions
      functions: this.mergeFunctions(
        base?.functions || [],
        ours.functions,
        theirs.functions
      ),
      
      // Merge main function body
      mainBody: this.mergeMainBody(
        base?.mainBody || '',
        ours.mainBody,
        theirs.mainBody
      )
    };
  }

  /**
   * Choose the most recent version directive.
   */
  private mergeVersion(
    base: string | null | undefined,
    ours: string | null,
    theirs: string | null
  ): string | null {
    // If either side changed version from base, use the changed one
    if (ours !== base) return ours;
    if (theirs !== base) return theirs;
    return ours;
  }

  /**
   * Union of precision qualifiers (no conflicts possible).
   */
  private mergePrecision(
    _base: string[],
    ours: string[],
    theirs: string[]
  ): string[] {
    const merged = new Set([...ours, ...theirs]);
    return Array.from(merged);
  }

  /**
   * Merge uniform declarations.
   * Uniforms with same name must have same type or it's a conflict.
   */
  private mergeUniforms(
    _base: UniformDeclaration[],
    ours: UniformDeclaration[],
    theirs: UniformDeclaration[]
  ): UniformDeclaration[] {
    const uniformMap = new Map<string, UniformDeclaration>();

    // Add ours
    for (const uniform of ours) {
      uniformMap.set(uniform.name, uniform);
    }

    // Add theirs (conflict if type differs)
    for (const uniform of theirs) {
      const existing = uniformMap.get(uniform.name);
      if (existing && existing.type !== uniform.type) {
        throw new Error(
          `Uniform type conflict: ${uniform.name} (${existing.type} vs ${uniform.type})`
        );
      }
      uniformMap.set(uniform.name, uniform);
    }

    return Array.from(uniformMap.values());
  }

  /**
   * Merge varying declarations similarly to uniforms.
   */
  private mergeVaryings(
    _base: VaryingDeclaration[],
    ours: VaryingDeclaration[],
    theirs: VaryingDeclaration[]
  ): VaryingDeclaration[] {
    const varyingMap = new Map<string, VaryingDeclaration>();

    for (const varying of ours) {
      varyingMap.set(varying.name, varying);
    }

    for (const varying of theirs) {
      const existing = varyingMap.get(varying.name);
      if (existing && existing.type !== varying.type) {
        throw new Error(
          `Varying type conflict: ${varying.name} (${existing.type} vs ${varying.type})`
        );
      }
      varyingMap.set(varying.name, varying);
    }

    return Array.from(varyingMap.values());
  }

  /**
   * Merge function definitions.
   * Functions with same signature can be overridden; different signatures coexist.
   */
  private mergeFunctions(
    base: FunctionDefinition[],
    ours: FunctionDefinition[],
    theirs: FunctionDefinition[]
  ): FunctionDefinition[] {
    const functionMap = new Map<string, FunctionDefinition>();

    // Add base functions
    for (const func of base) {
      const key = `${func.name}(${func.parameters})`;
      functionMap.set(key, func);
    }

    // Override/add from ours
    for (const func of ours) {
      const key = `${func.name}(${func.parameters})`;
      functionMap.set(key, func);
    }

    // Override/add from theirs
    for (const func of theirs) {
      const key = `${func.name}(${func.parameters})`;
      
      // If both sides modified same function, it's a conflict
      const oursVersion = ours.find(
        f => `${f.name}(${f.parameters})` === key
      );
      const baseVersion = base.find(
        f => `${f.name}(${f.parameters})` === key
      );
      
      if (oursVersion && baseVersion && oursVersion.body !== func.body) {
        throw new Error(
          `Function conflict: ${func.name} modified in both branches`
        );
      }
      
      functionMap.set(key, func);
    }

    return Array.from(functionMap.values());
  }

  /**
   * Merge main() function body.
   * This is the trickiest part - use line-based merge with context.
   */
  private mergeMainBody(
    base: string,
    ours: string,
    theirs: string
  ): string {
    // If only one side changed, use that
    if (ours === base) return theirs;
    if (theirs === base) return ours;
    
    // Both changed - try line-based merge
    const oursLines = ours.split('\n');
    const theirsLines = theirs.split('\n');

    // Simple line-based merge (could use a proper diff3 algorithm)
    // For this example, we'll combine unique lines from both
    const mergedLines = new Set([...oursLines, ...theirsLines]);
    
    // If both added significantly different code, it might be a conflict
    if (Math.abs(oursLines.length - theirsLines.length) > 5) {
      throw new Error(
        'Main function conflict: substantial changes on both branches'
      );
    }

    return Array.from(mergedLines).join('\n');
  }
}

/**
 * Example usage:
 * 
 * ```typescript
 * const repo = await Repository.open('./shader-repo');
 * const strategy = new ShaderMergeStrategy();
 * 
 * // Register the custom strategy
 * repo.mergeRegistry.register(strategy);
 * 
 * // Set as default for .glsl files
 * repo.mergeRegistry.setDefaultForPattern('*.glsl', strategy);
 * 
 * // Now merges will use semantic shader merging
 * const result = await repo.merge('feature-branch');
 * ```
 */

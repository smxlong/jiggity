/**
 * GLSL shader validation.
 * 
 * Validates GLSL syntax and reports errors.
 * In a production system, this would use a real GLSL compiler/validator.
 */

import type { ValidationResult, ValidationError, ValidationWarning } from './types.js';

/**
 * Validate GLSL shader syntax.
 * 
 * This is a simplified validator for demonstration.
 * A production implementation would:
 * - Use glslang or similar for real validation
 * - Check GLSL version compatibility
 * - Validate uniform/attribute usage
 * - Check for undefined functions/variables
 */
export async function validateShader(source: string): Promise<ValidationResult> {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  const lines = source.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';
    const lineNum = i + 1;

    // Check for common syntax errors
    
    // Missing semicolons (very basic check)
    if (line.trim().match(/^(uniform|varying|attribute|in|out)\s+\w+\s+\w+[^;]*$/) &&
        !line.includes('{') && !line.includes('//')) {
      errors.push({
        line: lineNum,
        column: line.length,
        message: 'Missing semicolon',
        severity: 'error'
      });
    }

    // Unmatched braces (simple check)
    const openBraces = (line.match(/\{/g) || []).length;
    const closeBraces = (line.match(/\}/g) || []).length;
    if (openBraces !== closeBraces && line.includes('void main')) {
      warnings.push({
        line: lineNum,
        column: 0,
        message: 'Possibly unmatched braces',
        severity: 'warning'
      });
    }

    // Invalid precision values
    if (line.includes('precision') && !line.match(/precision\s+(lowp|mediump|highp)/)) {
      errors.push({
        line: lineNum,
        column: line.indexOf('precision'),
        message: 'Invalid precision qualifier',
        severity: 'error'
      });
    }
  }

  // Check for main function
  if (!source.includes('void main')) {
    errors.push({
      line: 0,
      column: 0,
      message: 'Missing main function',
      severity: 'error'
    });
  }

  // Overall brace matching
  const totalOpen = (source.match(/\{/g) || []).length;
  const totalClose = (source.match(/\}/g) || []).length;
  if (totalOpen !== totalClose) {
    errors.push({
      line: 0,
      column: 0,
      message: `Unmatched braces: ${totalOpen} open, ${totalClose} close`,
      severity: 'error'
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Custom error class for shader validation failures.
 */
export class ShaderValidationError extends Error {
  constructor(
    message: string,
    public readonly line: number,
    public readonly column: number,
    public readonly source?: string
  ) {
    super(message);
    this.name = 'ShaderValidationError';
  }

  /**
   * Format error message with context.
   */
  formatWithContext(): string {
    if (!this.source) {
      return `${this.message} at line ${this.line}, column ${this.column}`;
    }

    const lines = this.source.split('\n');
    const errorLine = lines[this.line - 1] || '';
    const pointer = ' '.repeat(this.column) + '^';

    return `${this.message} at line ${this.line}, column ${this.column}:
${errorLine}
${pointer}`;
  }
}

/**
 * Throw if shader validation fails.
 */
export async function validateShaderOrThrow(source: string): Promise<void> {
  const result = await validateShader(source);

  if (!result.valid) {
    const firstError = result.errors[0];
    if (firstError) {
      throw new ShaderValidationError(
        firstError.message,
        firstError.line,
        firstError.column,
        source
      );
    }
    throw new Error('Shader validation failed');
  }
}

/**
 * Example usage:
 * 
 * ```typescript
 * const shader = generateShader(prompt);
 * 
 * try {
 *   await validateShaderOrThrow(shader);
 *   await repo.writeFile('shader.glsl', shader);
 *   await repo.commit('Add validated shader');
 * } catch (error) {
 *   if (error instanceof ShaderValidationError) {
 *     console.error(error.formatWithContext());
 *   }
 * }
 * ```
 */

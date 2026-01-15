/**
 * Utility functions for shader parsing and serialization.
 */

import type { ParsedShader, UniformDeclaration, VaryingDeclaration } from './types.js';

/**
 * Parse GLSL shader source into structured representation.
 * 
 * This is a simplified parser for demonstration purposes.
 * A production implementation would use a proper GLSL parser.
 */
export function parseShader(source: string): ParsedShader {
  const lines = source.split('\n');
  
  const parsed: ParsedShader = {
    version: null,
    precision: [],
    uniforms: [],
    varyings: [],
    functions: [],
    mainBody: ''
  };

  let inMainFunction = false;
  let mainBodyLines: string[] = [];
  let braceCount = 0;

  for (const line of lines) {
    const trimmed = line.trim();

    // Version directive
    if (trimmed.startsWith('#version')) {
      parsed.version = trimmed;
      continue;
    }

    // Precision qualifiers
    if (trimmed.startsWith('precision')) {
      parsed.precision.push(trimmed);
      continue;
    }

    // Uniform declarations
    if (trimmed.startsWith('uniform')) {
      const uniform = parseUniform(trimmed);
      if (uniform) {
        parsed.uniforms.push(uniform);
      }
      continue;
    }

    // Varying/attribute declarations
    if (trimmed.match(/^(varying|attribute|in|out)\s+/)) {
      const varying = parseVarying(trimmed);
      if (varying) {
        parsed.varyings.push(varying);
      }
      continue;
    }

    // Main function
    if (trimmed.includes('void main()')) {
      inMainFunction = true;
      braceCount = 0;
      continue;
    }

    if (inMainFunction) {
      for (const char of line) {
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;
      }

      if (braceCount > 0) {
        mainBodyLines.push(line);
      } else if (braceCount === 0 && mainBodyLines.length > 0) {
        inMainFunction = false;
        parsed.mainBody = mainBodyLines.join('\n');
      }
    }

    // Function definitions (simplified - not parsing full functions)
    if (trimmed.match(/^\w+\s+\w+\s*\([^)]*\)\s*\{/)) {
      // This would need proper parsing in production
      const funcMatch = trimmed.match(/^(\w+)\s+(\w+)\s*\(([^)]*)\)/);
      if (funcMatch) {
        parsed.functions.push({
          returnType: funcMatch[1] || 'void',
          name: funcMatch[2] || 'unknown',
          parameters: funcMatch[3] || '',
          body: '/* function body */'
        });
      }
    }
  }

  return parsed;
}

/**
 * Parse uniform declaration.
 */
function parseUniform(line: string): UniformDeclaration | null {
  // uniform type name[arraySize];
  const match = line.match(/uniform\s+(\w+)\s+(\w+)(?:\[(\d+)\])?/);
  
  if (!match) return null;

  return {
    type: match[1] || 'unknown',
    name: match[2] || 'unknown',
    arraySize: match[3] ? parseInt(match[3], 10) : undefined
  };
}

/**
 * Parse varying/attribute declaration.
 */
function parseVarying(line: string): VaryingDeclaration | null {
  // (varying|attribute|in|out) type name;
  const match = line.match(/(varying|attribute|in|out)\s+(\w+)\s+(\w+)/);
  
  if (!match) return null;

  return {
    qualifier: match[1] as 'varying' | 'attribute' | 'in' | 'out',
    type: match[2] || 'unknown',
    name: match[3] || 'unknown'
  };
}

/**
 * Serialize parsed shader back to GLSL source.
 */
export function serializeShader(shader: ParsedShader): string {
  const parts: string[] = [];

  // Version
  if (shader.version) {
    parts.push(shader.version);
    parts.push('');
  }

  // Precision
  if (shader.precision.length > 0) {
    parts.push(...shader.precision);
    parts.push('');
  }

  // Uniforms
  if (shader.uniforms.length > 0) {
    parts.push('// Uniforms');
    for (const uniform of shader.uniforms) {
      const arrayPart = uniform.arraySize ? `[${uniform.arraySize}]` : '';
      parts.push(`uniform ${uniform.type} ${uniform.name}${arrayPart};`);
    }
    parts.push('');
  }

  // Varyings
  if (shader.varyings.length > 0) {
    parts.push('// Varyings');
    for (const varying of shader.varyings) {
      parts.push(`${varying.qualifier} ${varying.type} ${varying.name};`);
    }
    parts.push('');
  }

  // Functions
  if (shader.functions.length > 0) {
    parts.push('// Functions');
    for (const func of shader.functions) {
      parts.push(`${func.returnType} ${func.name}(${func.parameters}) {`);
      parts.push(func.body);
      parts.push('}');
      parts.push('');
    }
  }

  // Main function
  parts.push('void main() {');
  if (shader.mainBody) {
    parts.push(shader.mainBody);
  }
  parts.push('}');

  return parts.join('\n');
}

/**
 * Format elapsed time in human-readable format.
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms.toFixed(0)}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Generate a random shader hash for demonstration.
 */
export function generateShaderHash(): string {
  return Math.random().toString(36).substring(2, 15);
}

/**
 * Truncate string for display.
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength - 3) + '...';
}

/**
 * Color console output (simple ANSI colors).
 */
export const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

export function colorize(text: string, color: keyof typeof colors): string {
  return `${colors[color]}${text}${colors.reset}`;
}

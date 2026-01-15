/**
 * Type definitions for the shader pipeline application.
 * 
 * Demonstrates how to extend Jigitty with domain-specific types.
 */

// TODO: Import from 'jigitty' once implemented
// import type { CommitIdentity } from 'jigitty';

/**
 * Commit identity type (will come from Jigitty)
 */
export interface CommitIdentity {
  name: string;
  email: string;
  timestamp: number;
}

/**
 * Metadata structure for shader commits.
 * Tracks AI generation parameters and performance metrics.
 */
export interface ShaderMetadata {
  /** The AI prompt that generated this shader */
  prompt: string;
  
  /** AI model used for generation */
  model: string;
  
  /** Temperature parameter for generation */
  temperature: number;
  
  /** How long generation took in milliseconds */
  generationTimeMs: number;
  
  /** Whether shader passed syntax validation */
  validated: boolean;
  
  /** Optional: The parent prompt this was based on */
  parentPrompt?: string;
  
  /** Optional: Performance benchmark results */
  performance?: ShaderPerformance;
  
  /** Optional: List of files generated together */
  generatedFiles?: string[];
}

/**
 * Performance metrics for a shader.
 */
export interface ShaderPerformance {
  /** Average frame render time in milliseconds */
  renderTimeMs: number;
  
  /** GPU memory usage in megabytes */
  gpuMemoryMB: number;
  
  /** Frames per second achieved */
  fps: number;
  
  /** Resolution tested at */
  resolution: [number, number];
}

/**
 * GLSL shader structure parsed from source.
 */
export interface ParsedShader {
  /** Shader version directive */
  version: string | null;
  
  /** Precision qualifiers */
  precision: string[];
  
  /** Uniform declarations */
  uniforms: UniformDeclaration[];
  
  /** Attribute/varying declarations */
  varyings: VaryingDeclaration[];
  
  /** Function definitions */
  functions: FunctionDefinition[];
  
  /** Main function body */
  mainBody: string;
}

/**
 * GLSL uniform declaration.
 */
export interface UniformDeclaration {
  type: string;
  name: string;
  arraySize?: number;
}

/**
 * GLSL varying/attribute declaration.
 */
export interface VaryingDeclaration {
  qualifier: 'attribute' | 'varying' | 'in' | 'out';
  type: string;
  name: string;
}

/**
 * GLSL function definition.
 */
export interface FunctionDefinition {
  returnType: string;
  name: string;
  parameters: string;
  body: string;
}

/**
 * Result of shader validation.
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

/**
 * Shader validation error.
 */
export interface ValidationError {
  line: number;
  column: number;
  message: string;
  severity: 'error';
}

/**
 * Shader validation warning.
 */
export interface ValidationWarning {
  line: number;
  column: number;
  message: string;
  severity: 'warning';
}

/**
 * Configuration for the shader pipeline.
 */
export interface PipelineConfig {
  /** Repository path */
  repoPath: string;
  
  /** Author identity for commits */
  author: CommitIdentity;
  
  /** Enable automatic validation after merges */
  autoValidate: boolean;
  
  /** Enable performance benchmarking */
  enableBenchmarks: boolean;
  
  /** Cache size for storage backend */
  cacheSize: number;
}

/**
 * Result of a shader generation operation.
 */
export interface GenerationResult {
  /** Generated shader code */
  code: string;
  
  /** Metadata about the generation */
  metadata: ShaderMetadata;
  
  /** Validation result if validated */
  validation?: ValidationResult;
}

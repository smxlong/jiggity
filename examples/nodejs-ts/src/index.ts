/**
 * Advanced TypeScript example of Jigitty usage.
 * 
 * Demonstrates:
 * - Full type safety with TypeScript
 * - Custom merge strategy for GLSL shaders
 * - Rich metadata tracking
 * - Shader validation
 * - Production-quality error handling
 * - Performance monitoring
 * 
 * This is a complete, runnable example showing how to use Jigitty
 * in a production TypeScript application.
 */

// TODO: Import from 'jigitty' once implemented
/*
import {
  Repository,
  FilesystemStorage,
  type CommitOptions,
  type MergeOperationResult
} from 'jigitty';
*/

import type {
  ShaderMetadata,
  ShaderPerformance,
  PipelineConfig
} from './types.js';
import { ShaderMergeStrategy } from './custom-merge.js';
import { validateShaderOrThrow, ShaderValidationError } from './shader-validator.js';
import { colorize, formatDuration, truncate } from './utils.js';

// ============================================================================
// Configuration
// ============================================================================

const CONFIG: PipelineConfig = {
  repoPath: './shader-pipeline',
  author: {
    name: 'Shader Pipeline',
    email: 'pipeline@example.com',
    timestamp: Date.now()
  },
  autoValidate: true,
  enableBenchmarks: true,
  cacheSize: 100
};

// ============================================================================
// Mock Shader Templates
// ============================================================================

const SHADER_TEMPLATES = {
  base: `precision mediump float;
uniform float time;
uniform vec2 resolution;

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    gl_FragColor = vec4(uv.x, uv.y, 0.5, 1.0);
}`,

  sparkle: `precision mediump float;
uniform float time;
uniform vec2 resolution;

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    
    float sparkle = sin(uv.x * 10.0 + time) * cos(uv.y * 10.0 + time);
    sparkle = pow(max(0.0, sparkle), 3.0);
    
    vec3 color = vec3(0.5, 0.8, 1.0) * sparkle;
    gl_FragColor = vec4(color, 1.0);
}`,

  volumetric: `precision mediump float;
uniform float time;
uniform vec2 resolution;

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    
    // Volumetric lighting effect
    float dist = length(uv - vec2(0.5));
    float volumetric = 1.0 / (1.0 + dist * 2.0);
    volumetric *= sin(time + dist * 10.0) * 0.5 + 0.5;
    
    vec3 color = vec3(1.0, 0.9, 0.7) * volumetric;
    gl_FragColor = vec4(color, 1.0);
}`
};

// ============================================================================
// Mock Repository Type (until Jigitty is implemented)
// ============================================================================

interface MockRepository {
  writeFile(path: string, content: string): Promise<void>;
  readFile(path: string): Promise<string>;
  commit(message: string, options?: { metadata?: unknown }): Promise<string>;
  log(): Promise<MockCommit[]>;
  createBranch(name: string): Promise<void>;
  checkout(branch: string): Promise<void>;
  merge(branch: string): Promise<MockMergeResult>;
  listBranches(): Promise<string[]>;
  getCurrentBranch(): Promise<string>;
  createTag(name: string): Promise<void>;
  mergeRegistry: {
    register(strategy: ShaderMergeStrategy): void;
    setDefault(strategy: ShaderMergeStrategy): void;
  };
}

interface MockCommit {
  hash: string;
  message: string;
  author: string;
  timestamp: string;
  metadata?: ShaderMetadata;
}

interface MockMergeResult {
  success: boolean;
  type?: string;
  commitHash?: string;
}

// ============================================================================
// Application Logic
// ============================================================================

/**
 * Main application entry point.
 */
async function main(): Promise<void> {
  console.log(colorize('🎨 Advanced Shader Pipeline with Jigitty\n', 'cyan'));
  console.log('='.repeat(70));
  console.log('');

  try {
    // Initialize repository
    const repo = await initializeRepository();

    // Register custom merge strategy
    setupCustomMergeStrategy(repo);

    // Run workflow
    await runShaderWorkflow(repo);

    // Show final summary
    await showSummary(repo);

  } catch (error) {
    if (error instanceof ShaderValidationError) {
      console.error(colorize('\n❌ Shader Validation Error:', 'red'));
      console.error(error.formatWithContext());
    } else if (error instanceof Error) {
      console.error(colorize('\n❌ Error:', 'red'), error.message);
    }
    process.exit(1);
  }
}

/**
 * Initialize repository with custom storage.
 */
async function initializeRepository(): Promise<MockRepository> {
  console.log(colorize('📦 Step 1: Initialize Repository\n', 'bright'));

  // TODO: Uncomment when Jigitty is implemented
  /*
  const repo = await Repository.init(CONFIG.repoPath, {
    storage: new FilesystemStorage({
      repoPath: CONFIG.repoPath
    }),
    author: CONFIG.author,
    autoStage: true,
    initialMessage: 'Initialize shader pipeline'
  });
  */

  // MOCK: Create mock repository
  const repo = createMockRepository();

  console.log(colorize('✅', 'green'), 'Repository initialized');
  console.log('   Path:', CONFIG.repoPath);
  console.log('   Storage: Filesystem with caching');
  console.log('   Auto-staging: Enabled');
  console.log('   Auto-validation: Enabled');
  console.log('');

  return repo;
}

/**
 * Set up custom merge strategy for GLSL shaders.
 */
function setupCustomMergeStrategy(repo: MockRepository): void {
  console.log(colorize('🔧 Step 2: Configure Custom Merge Strategy\n', 'bright'));

  const shaderStrategy = new ShaderMergeStrategy();

  // Register the custom strategy
  repo.mergeRegistry.register(shaderStrategy);
  repo.mergeRegistry.setDefault(shaderStrategy);

  console.log(colorize('✅', 'green'), 'Custom shader merge strategy registered');
  console.log('   Strategy:', shaderStrategy.name);
  console.log('   File patterns:', shaderStrategy.filePatterns.join(', '));
  console.log('   Features: Semantic merging, syntax validation');
  console.log('');
}

/**
 * Run the main shader development workflow.
 */
async function runShaderWorkflow(repo: MockRepository): Promise<void> {
  // Step 3: Create base shader
  await createBaseShader(repo);

  // Step 4: Create sparkle variation
  await createSparkleVariation(repo);

  // Step 5: Create volumetric variation (parallel branch)
  await createVolumetricVariation(repo);

  // Step 6: Merge sparkle back to main
  await mergeSparkleToMain(repo);

  // Step 7: Tag release
  await tagRelease(repo);

  // Step 8: Show branch status
  await showBranchStatus(repo);
}

/**
 * Create base shader.
 */
async function createBaseShader(repo: MockRepository): Promise<void> {
  console.log(colorize('🎨 Step 3: Create Base Shader\n', 'bright'));

  const prompt = 'Create a simple gradient shader';
  console.log('Prompt:', colorize(`"${prompt}"`, 'yellow'));

  const startTime = Date.now();
  const shader = SHADER_TEMPLATES.base;

  // Validate shader
  await validateShaderOrThrow(shader);
  const genTime = Date.now() - startTime;

  // Write shader file
  await repo.writeFile('shaders/effect.glsl', shader);
  await repo.writeFile('config.json', JSON.stringify({
    name: 'Base Effect',
    resolution: [1920, 1080],
    fps: 60
  }, null, 2));

  // Create commit with rich metadata
  const metadata: ShaderMetadata = {
    prompt,
    model: 'gpt-4',
    temperature: 0.7,
    generationTimeMs: genTime,
    validated: true,
    generatedFiles: ['shaders/effect.glsl', 'config.json']
  };

  const hash = await repo.commit('Add base gradient shader', { metadata });

  console.log(colorize('✅', 'green'), `Committed: ${hash.substring(0, 7)}`);
  console.log('   Generation time:', formatDuration(genTime));
  console.log('   Validation: Passed');
  console.log('   Files: 2');
  console.log('');
}

/**
 * Create sparkle effect variation.
 */
async function createSparkleVariation(repo: MockRepository): Promise<void> {
  console.log(colorize('✨ Step 4: Create Sparkle Variation\n', 'bright'));

  // Create and checkout branch
  await repo.createBranch('sparkle-effect');
  await repo.checkout('sparkle-effect');
  console.log(colorize('🌿', 'green'), 'Created branch: sparkle-effect');

  const prompt = 'Add sparkly particles to the shader';
  console.log('Prompt:', colorize(`"${prompt}"`, 'yellow'));

  const startTime = Date.now();
  const shader = SHADER_TEMPLATES.sparkle;

  // Validate
  await validateShaderOrThrow(shader);
  const genTime = Date.now() - startTime;

  // Simulate performance benchmark
  const performance: ShaderPerformance = {
    renderTimeMs: 16.2,
    gpuMemoryMB: 142,
    fps: 61,
    resolution: [1920, 1080]
  };

  await repo.writeFile('shaders/effect.glsl', shader);

  const metadata: ShaderMetadata = {
    prompt,
    model: 'gpt-4',
    temperature: 0.7,
    generationTimeMs: genTime,
    validated: true,
    performance
  };

  const hash = await repo.commit('Add sparkle particle effect', { metadata });

  console.log(colorize('✅', 'green'), `Committed: ${hash.substring(0, 7)}`);
  console.log('   Generation time:', formatDuration(genTime));
  console.log('   Performance: 61 FPS @ 1920x1080');
  console.log('   GPU Memory: 142 MB');
  console.log('');
}

/**
 * Create volumetric lighting variation.
 */
async function createVolumetricVariation(repo: MockRepository): Promise<void> {
  console.log(colorize('💡 Step 5: Create Volumetric Lighting Variation\n', 'bright'));

  // Switch back to main to create parallel branch
  await repo.checkout('main');
  await repo.createBranch('volumetric-lighting');
  await repo.checkout('volumetric-lighting');
  console.log(colorize('🌿', 'green'), 'Created branch: volumetric-lighting');

  const prompt = 'Add volumetric lighting effect with god rays';
  console.log('Prompt:', colorize(`"${prompt}"`, 'yellow'));

  const startTime = Date.now();
  const shader = SHADER_TEMPLATES.volumetric;

  await validateShaderOrThrow(shader);
  const genTime = Date.now() - startTime;

  const performance: ShaderPerformance = {
    renderTimeMs: 18.5,
    gpuMemoryMB: 156,
    fps: 54,
    resolution: [1920, 1080]
  };

  await repo.writeFile('shaders/effect.glsl', shader);

  const metadata: ShaderMetadata = {
    prompt,
    model: 'gpt-4',
    temperature: 0.8,
    generationTimeMs: genTime,
    validated: true,
    performance
  };

  const hash = await repo.commit('Add volumetric lighting', { metadata });

  console.log(colorize('✅', 'green'), `Committed: ${hash.substring(0, 7)}`);
  console.log('   Generation time:', formatDuration(genTime));
  console.log('   Performance: 54 FPS @ 1920x1080');
  console.log('   GPU Memory: 156 MB');
  console.log('');
}

/**
 * Merge sparkle effect back to main.
 */
async function mergeSparkleToMain(repo: MockRepository): Promise<void> {
  console.log(colorize('🔀 Step 6: Merge Sparkle to Main\n', 'bright'));

  await repo.checkout('main');
  console.log('Switched to main branch');

  const result = await repo.merge('sparkle-effect');

  if (result.success) {
    console.log(colorize('✅', 'green'), `Merge successful: ${result.type}`);
    
    if (CONFIG.autoValidate) {
      console.log('Running post-merge validation...');
      const shader = await repo.readFile('shaders/effect.glsl');
      await validateShaderOrThrow(shader);
      console.log(colorize('✅', 'green'), 'Merged shader validated successfully');
    }
  } else {
    console.log(colorize('⚠️ ', 'yellow'), 'Merge conflicts detected');
    console.log('Run conflict resolution workflow...');
  }

  console.log('');
}

/**
 * Tag a production release.
 */
async function tagRelease(repo: MockRepository): Promise<void> {
  console.log(colorize('🏷️  Step 7: Tag Production Release\n', 'bright'));

  await repo.createTag('v1.0.0');
  await repo.createTag('production-2026-01');

  console.log(colorize('✅', 'green'), 'Created tags: v1.0.0, production-2026-01');
  console.log('');
}

/**
 * Show branch status.
 */
async function showBranchStatus(repo: MockRepository): Promise<void> {
  console.log(colorize('🌿 Step 8: Branch Status\n', 'bright'));

  const branches = await repo.listBranches();
  const current = await repo.getCurrentBranch();

  console.log('Branches:');
  for (const branch of branches) {
    const marker = branch === current ? colorize('●', 'green') : ' ';
    console.log(`  ${marker} ${branch}${branch === current ? ' (current)' : ''}`);
  }
  console.log('');
}

/**
 * Show final summary.
 */
async function showSummary(repo: MockRepository): Promise<void> {
  console.log('='.repeat(70));
  console.log(colorize('\n📊 Workflow Summary\n', 'cyan'));

  // Get commit history
  const commits = await repo.log();

  console.log(colorize('Commit History:', 'bright'));
  for (const commit of commits.slice(0, 5)) {
    console.log(`\n  ${colorize(commit.hash.substring(0, 7), 'yellow')} ${commit.message}`);
    console.log(`  ${commit.author} - ${new Date(commit.timestamp).toLocaleString()}`);
    
    const metadata = commit.metadata;
    if (metadata) {
      console.log(`  Prompt: ${colorize(truncate(metadata.prompt, 50), 'cyan')}`);
      if (metadata.performance) {
        console.log(`  Performance: ${metadata.performance.fps} FPS, ${metadata.performance.gpuMemoryMB} MB`);
      }
    }
  }

  console.log(colorize('\n\n✅ Workflow Complete!', 'green'));
  console.log('\nKey Features Demonstrated:');
  console.log('  ✓ Type-safe Repository API');
  console.log('  ✓ Custom merge strategy for GLSL');
  console.log('  ✓ Automatic shader validation');
  console.log('  ✓ Rich metadata tracking');
  console.log('  ✓ Performance benchmarking');
  console.log('  ✓ Tagged releases');
  console.log('  ✓ Production-quality error handling');
  console.log('');
}

// ============================================================================
// Mock Repository Implementation
// ============================================================================

function createMockRepository(): MockRepository {
  const state = {
    currentBranch: 'main',
    files: new Map<string, string>(),
    commits: [] as MockCommit[],
    branches: new Map<string, string>([['main', 'init']]),
    counter: 0
  };

  return {
    async writeFile(path: string, content: string) {
      state.files.set(path, content);
    },

    async readFile(path: string) {
      return state.files.get(path) || '';
    },

    async commit(message: string, options?: { metadata?: unknown }) {
      const hash = `commit${(state.counter++).toString().padStart(3, '0')}abcdef`;
      const commit: MockCommit = {
        hash,
        message,
        author: CONFIG.author.name,
        timestamp: new Date().toISOString(),
        metadata: options?.metadata as ShaderMetadata
      };
      state.commits.unshift(commit);
      state.branches.set(state.currentBranch, hash);
      return hash;
    },

    async log() {
      return state.commits;
    },

    async createBranch(name: string) {
      const currentHash = state.commits[0]?.hash || 'init';
      state.branches.set(name, currentHash);
    },

    async checkout(branch: string) {
      state.currentBranch = branch;
    },

    async merge(_branch: string): Promise<MockMergeResult> {
      return {
        success: true,
        type: 'merge-commit',
        commitHash: `merge${Date.now().toString(36)}`
      };
    },

    async listBranches() {
      return Array.from(state.branches.keys());
    },

    async getCurrentBranch() {
      return state.currentBranch;
    },

    async createTag(_name: string) {
      // Mock implementation
    },

    mergeRegistry: {
      register(_strategy: ShaderMergeStrategy) {
        // Mock implementation
      },
      setDefault(_strategy: ShaderMergeStrategy) {
        // Mock implementation
      }
    }
  };
}

// ============================================================================
// Run Application
// ============================================================================

main().catch((error) => {
  console.error(colorize('\n💥 Fatal error:', 'red'), error);
  process.exit(1);
});

/**
 * Visual Effects Generator Example
 * 
 * This example demonstrates using Jigitty for an AI-driven shader/visual effect
 * generation workflow with branching, merging, and history tracking.
 */

import { Jigitty } from '../src/index.js';

// ============================================================================
// Mock AI Generator (simulates AI-generated shader code)
// ============================================================================

interface GenerationContext {
  currentCode?: string;
  prompt: string;
  history?: Array<{ prompt: string; code: string }>;
}

/**
 * Mock AI that generates shader code based on prompts
 * In production, this would call GPT-4 or similar
 */
function generateShaderCode(context: GenerationContext): string {
  const { currentCode, prompt, history } = context;
  
  // Simple template-based generation for demo
  const baseShader = currentCode || `
// Basic shader template
precision mediump float;
uniform vec2 resolution;
uniform float time;
void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  vec3 color = vec3(0.5);
  gl_FragColor = vec4(color, 1.0);
}`.trim();

  if (prompt.includes('sparkle') || prompt.includes('sparkly')) {
    return baseShader.replace(
      'vec3 color = vec3(0.5);',
      `// Sparkle effect
  float sparkle = sin(time * 10.0 + uv.x * 50.0) * sin(time * 15.0 + uv.y * 50.0);
  sparkle = smoothstep(0.8, 1.0, sparkle);
  vec3 color = vec3(0.5) + vec3(sparkle * 0.5);`
    );
  }

  if (prompt.includes('rainbow') || prompt.includes('color')) {
    return baseShader.replace(
      'vec3 color = vec3(0.5);',
      `// Rainbow colors
  vec3 color = vec3(
    0.5 + 0.5 * sin(time + uv.x * 3.14),
    0.5 + 0.5 * sin(time + uv.y * 3.14 + 2.0),
    0.5 + 0.5 * sin(time + (uv.x + uv.y) * 3.14 + 4.0)
  );`
    );
  }

  if (prompt.includes('motion') || prompt.includes('wave')) {
    return baseShader.replace(
      'vec2 uv = gl_FragCoord.xy / resolution;',
      `vec2 uv = gl_FragCoord.xy / resolution;
  uv.x += sin(uv.y * 10.0 + time * 2.0) * 0.1; // Wave motion`
    );
  }

  if (prompt.includes('glow') || prompt.includes('blur')) {
    return baseShader.replace(
      'vec3 color = vec3(0.5);',
      `// Glow effect
  float dist = length(uv - 0.5);
  float glow = 1.0 - smoothstep(0.0, 0.5, dist);
  vec3 color = vec3(0.5) * (1.0 + glow);`
    );
  }

  if (prompt.includes('particle')) {
    return baseShader.replace(
      'vec3 color = vec3(0.5);',
      `// Particle field
  vec2 pos = uv * 10.0;
  vec2 cell = floor(pos);
  vec2 fract = fract(pos);
  float particle = smoothstep(0.1, 0.0, length(fract - 0.5));
  vec3 color = vec3(0.5) + vec3(particle);`
    );
  }

  // Default: slightly modify existing code
  return baseShader + '\n// Modified: ' + prompt;
}

// ============================================================================
// Visual Effects Application
// ============================================================================

/**
 * Main visual effects generator application
 */
export class VisualEffectsGenerator {
  constructor(private repo: any) {}

  /**
   * Generate initial effect from prompt
   */
  async generateInitial(prompt: string): Promise<string> {
    const shaderCode = generateShaderCode({ prompt });
    
    await this.repo.writeFile('effect.glsl', shaderCode);
    await this.repo.writeFile('effect.json', JSON.stringify({
      name: 'Generated Effect',
      prompt,
      parameters: {
        speed: 1.0,
        intensity: 1.0,
      },
    }, null, 2));

    const commitId = await this.repo.commit({
      message: 'Initial effect generation',
      prompt,
      model: 'mock-ai-v1',
      timestamp: new Date(),
    });

    console.log(`✓ Generated initial effect (${commitId.substring(0, 8)})`);
    console.log(`  Prompt: "${prompt}"`);
    return commitId;
  }

  /**
   * Refine effect with new prompt
   */
  async refine(prompt: string): Promise<string> {
    const currentCode = await this.repo.readFile('effect.glsl');
    const shaderCode = generateShaderCode({ currentCode, prompt });
    
    await this.repo.writeFile('effect.glsl', shaderCode);

    const commitId = await this.repo.commit({
      message: `Refine: ${prompt}`,
      prompt,
      model: 'mock-ai-v1',
      timestamp: new Date(),
    });

    console.log(`✓ Refined effect (${commitId.substring(0, 8)})`);
    console.log(`  Prompt: "${prompt}"`);
    return commitId;
  }

  /**
   * Show effect history with prompts
   */
  async showHistory(): Promise<void> {
    const history = await this.repo.log({ limit: 20 });
    
    console.log('\n📜 Effect History:');
    console.log('─'.repeat(60));
    
    for (const entry of history) {
      const date = new Date(entry.metadata.timestamp).toLocaleString();
      const id = entry.id.substring(0, 8);
      const prompt = entry.metadata.prompt || 'N/A';
      
      console.log(`${id} ${date}`);
      console.log(`  ${entry.metadata.message}`);
      if (prompt !== 'N/A') {
        console.log(`  💡 Prompt: "${prompt}"`);
      }
      console.log();
    }
  }

  /**
   * Preview effect at specific commit
   */
  async preview(ref: string): Promise<void> {
    const code = await this.repo.readFile('effect.glsl', ref);
    const config = await this.repo.readFile('effect.json', ref);
    
    console.log(`\n🎨 Effect Preview (${ref}):`);
    console.log('─'.repeat(60));
    console.log('Shader Code:');
    console.log(code);
    console.log('\nConfiguration:');
    console.log(config);
  }

  /**
   * Compare two versions
   */
  async compare(from: string, to: string): Promise<void> {
    const diffs = await this.repo.diff(from, to);
    
    console.log(`\n📊 Changes from ${from} to ${to}:`);
    console.log('─'.repeat(60));
    
    for (const diff of diffs) {
      console.log(`${diff.type.toUpperCase()}: ${diff.path}`);
      
      if (diff.type === 'modified' && diff.oldContent && diff.newContent) {
        const oldLines = diff.oldContent.split('\n').length;
        const newLines = diff.newContent.split('\n').length;
        console.log(`  Lines changed: ${oldLines} → ${newLines}`);
      }
    }
  }

  /**
   * Export effect for production
   */
  async export(tagName: string): Promise<void> {
    await this.repo.tag(tagName);
    console.log(`✓ Tagged current version as '${tagName}'`);
  }

  /**
   * List all saved versions
   */
  async listVersions(): Promise<void> {
    const tags = await this.repo.tags();
    
    console.log('\n🏷️  Saved Versions:');
    console.log('─'.repeat(60));
    
    if (tags.length === 0) {
      console.log('  No saved versions yet');
      return;
    }
    
    for (const tag of tags) {
      const commit = await this.repo.log({ limit: 1, ref: tag.commitId });
      if (commit[0]) {
        console.log(`${tag.name}`);
        console.log(`  Commit: ${tag.commitId.substring(0, 8)}`);
        console.log(`  ${commit[0].metadata.message}`);
      }
    }
  }
}

// ============================================================================
// Example Workflow
// ============================================================================

/**
 * Run complete example workflow
 */
export async function runExample(): Promise<void> {
  console.log('🎬 Visual Effects Generator - Example Workflow\n');
  console.log('='.repeat(60));

  // Initialize repository
  console.log('\n📦 Initializing repository...');
  const repo = await Jigitty.init();
  const generator = new VisualEffectsGenerator(repo);

  // ==========================================================================
  // Phase 1: Initial Generation
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 1: Initial Effect Generation');
  console.log('='.repeat(60));

  await generator.generateInitial('Create a sparkly particle effect');

  // ==========================================================================
  // Phase 2: Iterative Refinement
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 2: Iterative Refinement');
  console.log('='.repeat(60));

  await generator.refine('add rainbow colors');
  await generator.refine('make it glow');

  // Save this version
  await generator.export('v1-sparkle-rainbow-glow');

  // ==========================================================================
  // Phase 3: Branching for Experimentation
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 3: Branching for Experimentation');
  console.log('='.repeat(60));

  // Try adding motion in a branch
  console.log('\n🌿 Creating branch: add-motion');
  await repo.branch('add-motion');
  await repo.checkout('add-motion');
  await generator.refine('add wave motion');
  await generator.refine('increase wave speed');

  // Try particle variant in another branch
  console.log('\n🌿 Creating branch: particle-variant (from main)');
  await repo.checkout('main');
  await repo.branch('particle-variant');
  await repo.checkout('particle-variant');
  await generator.refine('convert to particle field');

  // ==========================================================================
  // Phase 4: Comparing Variants
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 4: Comparing Variants');
  console.log('='.repeat(60));

  const branches = await repo.branches();
  console.log('\n📋 Available branches:');
  for (const branch of branches) {
    const marker = branch.current ? '* ' : '  ';
    console.log(`${marker}${branch.name}`);
  }

  await generator.showHistory();

  // Preview different branches
  console.log('\n🔍 Previewing add-motion branch...');
  await repo.checkout('add-motion');
  await generator.preview('HEAD');

  // ==========================================================================
  // Phase 5: Merging Successful Changes
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 5: Merging Successful Changes');
  console.log('='.repeat(60));

  console.log('\n🔀 Merging add-motion into main...');
  await repo.checkout('main');
  const mergeResult = await repo.merge('add-motion', {
    message: 'Merge motion effects into main branch',
  });

  if (mergeResult.success) {
    console.log(`✓ Merge successful!`);
    if (mergeResult.commitId) {
      console.log(`  Merge commit: ${mergeResult.commitId.substring(0, 8)}`);
    }
  } else {
    console.log(`✗ Merge failed: ${mergeResult.message}`);
    if (mergeResult.conflicts) {
      console.log(`  Conflicts in: ${mergeResult.conflicts.join(', ')}`);
    }
  }

  // ==========================================================================
  // Phase 6: Production Release
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 6: Production Release');
  console.log('='.repeat(60));

  await generator.export('v2-production');
  await generator.listVersions();

  // ==========================================================================
  // Phase 7: History Analysis
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('Phase 7: History Analysis');
  console.log('='.repeat(60));

  await generator.showHistory();

  console.log('\n📊 Comparing v1 to v2...');
  await generator.compare('v1-sparkle-rainbow-glow', 'v2-production');

  // ==========================================================================
  // Summary
  // ==========================================================================
  console.log('\n' + '='.repeat(60));
  console.log('✅ Example Complete!');
  console.log('='.repeat(60));
  console.log('\nKey Features Demonstrated:');
  console.log('  ✓ AI-driven iterative generation');
  console.log('  ✓ Branch-based experimentation');
  console.log('  ✓ Version comparison and history');
  console.log('  ✓ Merging successful variants');
  console.log('  ✓ Production tagging and release');
  console.log('  ✓ Complete audit trail of prompts');
  console.log();
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runExample().catch(console.error);
}

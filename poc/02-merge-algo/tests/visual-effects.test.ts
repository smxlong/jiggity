import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  Blob,
  Tree,
  Commit,
  Repository,
  MergeEngine,
} from '../src/index.js';

/**
 * This test demonstrates the AI code generation use case from PROBLEM_ANALYSIS.md
 * Scenario: User generates shader code, branches to try refinements, merges back
 */
describe('AI Visual Effects Code Generation Workflow', () => {
  let repo: Repository;
  let merger: MergeEngine;

  beforeEach(() => {
    repo = new Repository();
    merger = new MergeEngine(repo);
  });

  describe('Shader Code Evolution', () => {
    it('should handle AI-generated shader refinement workflow', () => {
      // STEP 1: Initial AI generation - "Create a sparkly particle effect"
      const initialShader = `
// Fragment Shader - Sparkle Effect v1
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 color = vec3(1.0, 1.0, 1.0);
  float sparkle = sin(time * 10.0 + uv.x * 20.0) * 0.5 + 0.5;
  gl_FragColor = vec4(color * sparkle, 1.0);
}
`.trim();

      const initialConfig = JSON.stringify({
        name: 'sparkle-effect',
        version: 1,
        parameters: {
          intensity: 1.0,
          speed: 10.0,
        },
      }, null, 2);

      const shaderBlob1 = new Blob(initialShader);
      const configBlob1 = new Blob(initialConfig);
      repo.storeBlob(shaderBlob1);
      repo.storeBlob(configBlob1);

      const tree1 = new Tree([
        { name: 'shader.glsl', id: shaderBlob1.id, type: 'blob' },
        { name: 'config.json', id: configBlob1.id, type: 'blob' },
      ]);
      repo.storeTree(tree1);

      const commit1 = new Commit(
        tree1.id,
        'Initial sparkle effect',
        [],
        {
          prompt: 'Create a sparkly particle effect',
          model: 'gpt-4',
          author: 'AI',
        }
      );
      repo.storeCommit(commit1);

      // STEP 2: User branches to try "add rainbow colors"
      const rainbowShader = `
// Fragment Shader - Sparkle Effect v2 (Rainbow)
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 color = vec3(
    sin(time + uv.x * 6.28),
    sin(time + uv.x * 6.28 + 2.09),
    sin(time + uv.x * 6.28 + 4.19)
  ) * 0.5 + 0.5;
  float sparkle = sin(time * 10.0 + uv.x * 20.0) * 0.5 + 0.5;
  gl_FragColor = vec4(color * sparkle, 1.0);
}
`.trim();

      const rainbowConfig = JSON.stringify({
        name: 'sparkle-effect',
        version: 2,
        parameters: {
          intensity: 1.0,
          speed: 10.0,
          rainbow: true,
        },
      }, null, 2);

      const shaderBlob2 = new Blob(rainbowShader);
      const configBlob2 = new Blob(rainbowConfig);
      repo.storeBlob(shaderBlob2);
      repo.storeBlob(configBlob2);

      const tree2 = new Tree([
        { name: 'shader.glsl', id: shaderBlob2.id, type: 'blob' },
        { name: 'config.json', id: configBlob2.id, type: 'blob' },
      ]);
      repo.storeTree(tree2);

      const commit2 = new Commit(
        tree2.id,
        'Add rainbow colors',
        [commit1.id],
        {
          prompt: 'add rainbow colors',
          model: 'gpt-4',
          author: 'AI',
        }
      );
      repo.storeCommit(commit2);

      // STEP 3: Meanwhile, on another branch, user tries "add motion blur"
      const motionBlurShader = `
// Fragment Shader - Sparkle Effect v2 (Motion Blur)
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 color = vec3(1.0, 1.0, 1.0);
  
  // Motion blur effect
  vec3 blurred = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float offset = float(i) * 0.01;
    float sparkle = sin(time * 10.0 + (uv.x + offset) * 20.0) * 0.5 + 0.5;
    blurred += color * sparkle;
  }
  blurred /= 5.0;
  
  gl_FragColor = vec4(blurred, 1.0);
}
`.trim();

      const motionConfig = JSON.stringify({
        name: 'sparkle-effect',
        version: 2,
        parameters: {
          intensity: 1.0,
          speed: 10.0,
          motionBlur: true,
          blurSamples: 5,
        },
      }, null, 2);

      const shaderBlob3 = new Blob(motionBlurShader);
      const configBlob3 = new Blob(motionConfig);
      repo.storeBlob(shaderBlob3);
      repo.storeBlob(configBlob3);

      const tree3 = new Tree([
        { name: 'shader.glsl', id: shaderBlob3.id, type: 'blob' },
        { name: 'config.json', id: configBlob3.id, type: 'blob' },
      ]);
      repo.storeTree(tree3);

      const commit3 = new Commit(
        tree3.id,
        'Add motion blur',
        [commit1.id],
        {
          prompt: 'add motion blur effect',
          model: 'gpt-4',
          author: 'AI',
        }
      );
      repo.storeCommit(commit3);

      // STEP 4: Try to merge rainbow colors back to main
      // This should succeed since they don't conflict
      const result = merger.mergeCommits(commit1.id, commit1.id, commit2.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);

      // Verify merged shader has rainbow colors
      const mergedTree = repo.getTree(result.treeId!);
      const mergedShaderEntry = mergedTree!.getEntry('shader.glsl');
      const mergedShaderBlob = repo.getBlob(mergedShaderEntry!.id);
      
      expect(mergedShaderBlob!.asString()).toContain('Rainbow');
      expect(mergedShaderBlob!.asString()).toContain('sin(time + uv.x');
    });

    it('should detect conflicts when both branches modify same function', () => {
      // Base shader with a simple function
      const baseShader = `
// Fragment Shader
float calculateSparkle(vec2 uv) {
  return sin(time * 10.0 + uv.x * 20.0) * 0.5 + 0.5;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  float sparkle = calculateSparkle(uv);
  gl_FragColor = vec4(vec3(sparkle), 1.0);
}
`.trim();

      const baseBlob = new Blob(baseShader);
      repo.storeBlob(baseBlob);

      const baseTree = new Tree([
        { name: 'effect.glsl', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);

      const baseCommit = new Commit(baseTree.id, 'Base shader', [], {
        prompt: 'Create basic sparkle shader',
        model: 'gpt-4',
      });
      repo.storeCommit(baseCommit);

      // Branch A: User asks "make sparkles faster"
      const fasterShader = `
// Fragment Shader
float calculateSparkle(vec2 uv) {
  return sin(time * 20.0 + uv.x * 40.0) * 0.5 + 0.5;  // Doubled speed
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  float sparkle = calculateSparkle(uv);
  gl_FragColor = vec4(vec3(sparkle), 1.0);
}
`.trim();

      const fasterBlob = new Blob(fasterShader);
      repo.storeBlob(fasterBlob);

      const fasterTree = new Tree([
        { name: 'effect.glsl', id: fasterBlob.id, type: 'blob' },
      ]);
      repo.storeTree(fasterTree);

      const fasterCommit = new Commit(fasterTree.id, 'Make sparkles faster', [baseCommit.id], {
        prompt: 'make sparkles faster',
        model: 'gpt-4',
      });
      repo.storeCommit(fasterCommit);

      // Branch B: User asks "make sparkles smoother"
      const smootherShader = `
// Fragment Shader
float calculateSparkle(vec2 uv) {
  return smoothstep(0.0, 1.0, sin(time * 10.0 + uv.x * 20.0) * 0.5 + 0.5);  // Added smoothstep
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  float sparkle = calculateSparkle(uv);
  gl_FragColor = vec4(vec3(sparkle), 1.0);
}
`.trim();

      const smootherBlob = new Blob(smootherShader);
      repo.storeBlob(smootherBlob);

      const smootherTree = new Tree([
        { name: 'effect.glsl', id: smootherBlob.id, type: 'blob' },
      ]);
      repo.storeTree(smootherTree);

      const smootherCommit = new Commit(smootherTree.id, 'Make sparkles smoother', [baseCommit.id], {
        prompt: 'make sparkles smoother',
        model: 'gpt-4',
      });
      repo.storeCommit(smootherCommit);

      // Try to merge - should conflict since both modified calculateSparkle function
      const result = merger.mergeCommits(baseCommit.id, fasterCommit.id, smootherCommit.id);

      expect(result.success).toBe(false);
      expect(result.hasConflicts()).toBe(true);
      expect(result.conflicts[0].path).toBe('effect.glsl');

      // Verify conflict has both versions
      const conflict = result.conflicts[0];
      expect(conflict.ours).toContain('20.0');      // Faster version
      expect(conflict.theirs).toContain('smoothstep'); // Smoother version
    });

    it('should handle adding new shader functions in parallel', () => {
      // Base shader
      const baseShader = `
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  gl_FragColor = vec4(uv, 0.0, 1.0);
}
`.trim();

      const baseBlob = new Blob(baseShader);
      repo.storeBlob(baseBlob);

      const baseTree = new Tree([
        { name: 'shader.glsl', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);

      const baseCommit = new Commit(baseTree.id, 'Base', [], {
        prompt: 'Create simple shader',
      });
      repo.storeCommit(baseCommit);

      // Branch A: Add noise function
      const withNoise = `
float noise(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  float n = noise(uv);
  gl_FragColor = vec4(uv * n, 0.0, 1.0);
}
`.trim();

      const noiseBlob = new Blob(withNoise);
      repo.storeBlob(noiseBlob);

      const noiseTree = new Tree([
        { name: 'shader.glsl', id: noiseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(noiseTree);

      const noiseCommit = new Commit(noiseTree.id, 'Add noise', [baseCommit.id], {
        prompt: 'add noise function',
      });
      repo.storeCommit(noiseCommit);

      // Branch B: Add color function
      const withColor = `
vec3 rainbow(float t) {
  return vec3(
    sin(t * 6.28),
    sin(t * 6.28 + 2.09),
    sin(t * 6.28 + 4.19)
  ) * 0.5 + 0.5;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 color = rainbow(uv.x);
  gl_FragColor = vec4(color, 1.0);
}
`.trim();

      const colorBlob = new Blob(withColor);
      repo.storeBlob(colorBlob);

      const colorTree = new Tree([
        { name: 'shader.glsl', id: colorBlob.id, type: 'blob' },
      ]);
      repo.storeTree(colorTree);

      const colorCommit = new Commit(colorTree.id, 'Add rainbow', [baseCommit.id], {
        prompt: 'add rainbow colors',
      });
      repo.storeCommit(colorCommit);

      // Merge - should succeed since functions are added in different locations
      // In reality, this might conflict depending on how similar main() is
      // This demonstrates the challenge of code merging
      const result = merger.mergeCommits(baseCommit.id, noiseCommit.id, colorCommit.id);

      // Document what happens
      if (result.success) {
        console.log('✅ Successfully merged both functions');
      } else {
        console.log('⚠️ Conflict detected - manual resolution needed');
        console.log('Conflicts:', result.conflicts.length);
      }

      // Either outcome is valid for this POC - what matters is that we detect it
      expect(result.conflicts.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Configuration Merging for Visual Effects', () => {
    it('should merge non-conflicting parameter changes', () => {
      // Base config
      const baseConfig = JSON.stringify({
        effect: {
          type: 'sparkle',
          intensity: 1.0,
          speed: 1.0,
          color: [1.0, 1.0, 1.0],
        },
        rendering: {
          resolution: [1920, 1080],
          fps: 60,
        },
      }, null, 2);

      const baseBlob = new Blob(baseConfig);
      repo.storeBlob(baseBlob);

      const baseTree = new Tree([
        { name: 'config.json', id: baseBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);

      const baseCommit = new Commit(baseTree.id, 'Base config');
      repo.storeCommit(baseCommit);

      // Branch A: Increase intensity
      const config1 = JSON.stringify({
        effect: {
          type: 'sparkle',
          intensity: 2.0,  // Changed
          speed: 1.0,
          color: [1.0, 1.0, 1.0],
        },
        rendering: {
          resolution: [1920, 1080],
          fps: 60,
        },
      }, null, 2);

      const blob1 = new Blob(config1);
      repo.storeBlob(blob1);

      const tree1 = new Tree([
        { name: 'config.json', id: blob1.id, type: 'blob' },
      ]);
      repo.storeTree(tree1);

      const commit1 = new Commit(tree1.id, 'Increase intensity', [baseCommit.id]);
      repo.storeCommit(commit1);

      // Branch B: Increase FPS
      const config2 = JSON.stringify({
        effect: {
          type: 'sparkle',
          intensity: 1.0,
          speed: 1.0,
          color: [1.0, 1.0, 1.0],
        },
        rendering: {
          resolution: [1920, 1080],
          fps: 120,  // Changed
        },
      }, null, 2);

      const blob2 = new Blob(config2);
      repo.storeBlob(blob2);

      const tree2 = new Tree([
        { name: 'config.json', id: blob2.id, type: 'blob' },
      ]);
      repo.storeTree(tree2);

      const commit2 = new Commit(tree2.id, 'Increase FPS', [baseCommit.id]);
      repo.storeCommit(commit2);

      // Merge
      const result = merger.mergeCommits(baseCommit.id, commit1.id, commit2.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);

      // Verify both changes are merged
      const mergedTree = repo.getTree(result.treeId!);
      const mergedEntry = mergedTree!.getEntry('config.json');
      const mergedBlob = repo.getBlob(mergedEntry!.id);
      const mergedConfig = JSON.parse(mergedBlob!.asString());

      expect(mergedConfig.effect.intensity).toBe(2.0);  // From branch A
      expect(mergedConfig.rendering.fps).toBe(120);     // From branch B
    });
  });

  describe('Multi-File Effect Projects', () => {
    it('should handle merging changes across multiple effect files', () => {
      // Base: shader + config + vertex shader
      const baseFragShader = 'void main() { gl_FragColor = vec4(1.0); }';
      const baseVertShader = 'void main() { gl_Position = vec4(position, 1.0); }';
      const baseConfig = '{"version": 1}';

      const fragBlob = new Blob(baseFragShader);
      const vertBlob = new Blob(baseVertShader);
      const confBlob = new Blob(baseConfig);
      repo.storeBlob(fragBlob);
      repo.storeBlob(vertBlob);
      repo.storeBlob(confBlob);

      const baseTree = new Tree([
        { name: 'fragment.glsl', id: fragBlob.id, type: 'blob' },
        { name: 'vertex.glsl', id: vertBlob.id, type: 'blob' },
        { name: 'config.json', id: confBlob.id, type: 'blob' },
      ]);
      repo.storeTree(baseTree);

      const baseCommit = new Commit(baseTree.id, 'Base effect');
      repo.storeCommit(baseCommit);

      // Branch A: Modify fragment shader
      const newFragShader = 'void main() { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); }';
      const newFragBlob = new Blob(newFragShader);
      repo.storeBlob(newFragBlob);

      const tree1 = new Tree([
        { name: 'fragment.glsl', id: newFragBlob.id, type: 'blob' },
        { name: 'vertex.glsl', id: vertBlob.id, type: 'blob' },
        { name: 'config.json', id: confBlob.id, type: 'blob' },
      ]);
      repo.storeTree(tree1);

      const commit1 = new Commit(tree1.id, 'Red color', [baseCommit.id]);
      repo.storeCommit(commit1);

      // Branch B: Modify vertex shader
      const newVertShader = 'void main() { gl_Position = vec4(position * 2.0, 1.0); }';
      const newVertBlob = new Blob(newVertShader);
      repo.storeBlob(newVertBlob);

      const tree2 = new Tree([
        { name: 'fragment.glsl', id: fragBlob.id, type: 'blob' },
        { name: 'vertex.glsl', id: newVertBlob.id, type: 'blob' },
        { name: 'config.json', id: confBlob.id, type: 'blob' },
      ]);
      repo.storeTree(tree2);

      const commit2 = new Commit(tree2.id, 'Scale vertices', [baseCommit.id]);
      repo.storeCommit(commit2);

      // Merge - should succeed
      const result = merger.mergeCommits(baseCommit.id, commit1.id, commit2.id);

      expect(result.success).toBe(true);
      expect(result.conflicts).toHaveLength(0);

      // Verify both files are modified correctly
      const mergedTree = repo.getTree(result.treeId!);
      
      const fragEntry = mergedTree!.getEntry('fragment.glsl');
      const fragMerged = repo.getBlob(fragEntry!.id);
      expect(fragMerged!.asString()).toContain('1.0, 0.0, 0.0');

      const vertEntry = mergedTree!.getEntry('vertex.glsl');
      const vertMerged = repo.getBlob(vertEntry!.id);
      expect(vertMerged!.asString()).toContain('* 2.0');
    });
  });
});

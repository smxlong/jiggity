# Node.js Example (JavaScript) - AI Shader Generator

A command-line application demonstrating Jigitty usage in Node.js with plain JavaScript. Shows typical CLI workflow for managing AI-generated shader code with version control.

## Overview

This example simulates an AI-powered shader generator that:
- Generates shader code based on text prompts
- Tracks prompt history in commit messages
- Creates branches for variations
- Merges successful experiments
- Uses filesystem storage for persistence

## Use Case: Prompt-Driven Shader Evolution

An AI shader generator where:
1. User provides prompts like "make it sparkle" or "add motion blur"
2. AI generates new shader code (simulated)
3. Each generation is committed with the prompt as metadata
4. Multiple variations are explored on branches
5. Successful variations are merged back to main

## Features

- ✅ Filesystem storage (portable across machines)
- ✅ CLI-style workflow with multiple commands
- ✅ Simulate AI shader generation
- ✅ Track prompts in commit metadata
- ✅ Branch for variations
- ✅ Merge with conflict detection
- ✅ View history with prompts
- ✅ Export shaders for production use

## File Structure

```
nodejs-js/
├── package.json    # Node.js project config
├── index.js        # Main application
└── README.md       # This file
```

## How to Run

### Installation
```bash
# Install dependencies (once Jigitty is published)
npm install

# For now, just has the package.json ready
```

### Usage
```bash
# Run the demo workflow
node index.js

# The script demonstrates:
# 1. Repository initialization
# 2. Initial shader generation
# 3. Creating variations on branches
# 4. Merging successful variants
# 5. Viewing history
```

## Key API Patterns Demonstrated

### 1. Filesystem Storage for Node.js
```javascript
const { Repository, FilesystemStorage } = require('jigitty');

const repo = await Repository.init('./shader-repo', {
  storage: new FilesystemStorage({
    repoPath: './shader-repo'
  }),
  author: {
    name: 'Shader Generator',
    email: 'ai@example.com'
  }
});
```

### 2. Commit with Rich Metadata
```javascript
// Store AI prompt and generation parameters in metadata
await repo.commit('Generate sparkle effect', {
  metadata: {
    prompt: 'Create a sparkly particle effect',
    model: 'gpt-4',
    temperature: 0.7,
    generationTime: 2.3
  }
});
```

### 3. Branch-Based Variation Exploration
```javascript
// Try different variations from same starting point
await repo.createBranch('variation-1');
await repo.checkout('variation-1');
await generateShader('more intense sparkles');
await repo.commit('Increase sparkle intensity');

await repo.checkout('main');
await repo.createBranch('variation-2');
await repo.checkout('variation-2');
await generateShader('add color shifting');
await repo.commit('Add rainbow colors');
```

### 4. Merge with Conflict Handling
```javascript
// Merge successful variation
await repo.checkout('main');
const result = await repo.merge('variation-1');

if (!result.success) {
  console.log('Conflicts detected:');
  result.conflicts.forEach(conflict => {
    console.log(`  - ${conflict.path}`);
    console.log(`    Base: ${conflict.base}`);
    console.log(`    Ours: ${conflict.ours}`);
    console.log(`    Theirs: ${conflict.theirs}`);
  });
}
```

### 5. History with Metadata
```javascript
// View commit history with prompts
const commits = await repo.log();
commits.forEach(commit => {
  console.log(`${commit.hash.substring(0, 7)} - ${commit.message}`);
  if (commit.metadata?.prompt) {
    console.log(`  Prompt: "${commit.metadata.prompt}"`);
  }
});
```

## Workflow Demonstration

The example runs through this workflow:

```
1. Initialize repository
   └─> Create initial base shader

2. Generate sparkle effect (main branch)
   └─> Commit: "Add sparkle effect"
       Prompt: "Create sparkly particles"

3. Branch: Add motion (variation-1)
   └─> Generate with prompt: "Add motion blur"
   └─> Commit on variation-1

4. Branch: Add color (variation-2)
   └─> Generate with prompt: "Add rainbow colors"
   └─> Commit on variation-2

5. Merge variation-1 into main
   └─> Success: Fast-forward or merge commit

6. Try to merge variation-2
   └─> Potential conflict in color code
   └─> Show conflict resolution

7. View final history
   └─> Display all commits with prompts
```

## Simulated AI Generation

The example includes a mock AI shader generator:

```javascript
function generateShader(prompt) {
  // In real app, this would call an AI API
  // For demo, generates different shader variants
  const shaderTemplate = `
    // Generated from prompt: "${prompt}"
    // Model: GPT-4, Temperature: 0.7
    
    precision mediump float;
    uniform float time;
    
    void main() {
      // ${prompt}
      ${generateEffectCode(prompt)}
    }
  `;
  return shaderTemplate;
}
```

## API Design Notes

### What Works Well
- Filesystem storage is perfect for CLI tools
- Metadata in commits is natural for tracking prompts
- Branch workflow maps well to "try different directions"
- Automatic staging removes friction from CLI usage

### Potential Improvements
- Could provide a "repo.hasUnmergedBranches()" helper
- Conflict resolution could suggest merge strategies
- Log could have a "format" option for different outputs
- Could add "repo.diff(commit1, commit2)" for comparisons

## Real-World Extensions

In a production application, you would:

1. **Integrate Real AI**
   - Call OpenAI, Anthropic, or local LLM
   - Pass shader history as context
   - Include syntax validation

2. **Add Testing**
   - Compile shaders after generation
   - Run visual regression tests
   - Validate GPU compatibility

3. **Visual Diff**
   - Render shader output
   - Generate comparison images
   - Show side-by-side in terminal

4. **Interactive CLI**
   - Use inquirer.js for prompts
   - Add interactive conflict resolution
   - Show branch visualizations

5. **Performance Metrics**
   - Track render time in metadata
   - Store GPU usage stats
   - Compare performance across commits

## Notes

- **CommonJS vs ESM**: Example uses require(), can easily convert to import
- **Filesystem Storage**: Repos are portable - can commit to Git, share via zip
- **Error Handling**: Production code should add try/catch and validation
- **Async/Await**: All API calls are async, use await throughout

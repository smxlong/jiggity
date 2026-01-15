# Jigitty Sample Applications

This directory contains three sample applications demonstrating how to use Jigitty in different environments and use cases. These examples validate the API design and show best practices for consuming the library.

## 📦 Examples Overview

### 1. **Web SPA (Vanilla JavaScript)** - `web-spa/`
A simple single-page application demonstrating browser usage with IndexedDB storage.

- **Environment**: Browser (vanilla JS, no build tools)
- **Storage**: IndexedDB
- **Use Case**: Visual effects prototype manager
- **Target Audience**: Frontend developers wanting quick prototyping
- **Key Features**:
  - Basic repository operations (init, commit, branch)
  - File browser and commit history viewer
  - Simple UI with no framework dependencies

### 2. **Node.js App (JavaScript)** - `nodejs-js/`
A command-line application showing typical Node.js usage patterns.

- **Environment**: Node.js (CommonJS/ESM)
- **Storage**: Filesystem
- **Use Case**: AI shader generator with prompt tracking
- **Target Audience**: Backend developers and tool builders
- **Key Features**:
  - CLI-style workflow
  - Branching for effect variations
  - Merge operations with conflict handling
  - Visual effects generation simulation

### 3. **TypeScript Node.js App** - `nodejs-ts/`
A production-quality application demonstrating advanced features and type safety.

- **Environment**: Node.js with TypeScript
- **Storage**: Custom storage backend
- **Use Case**: Advanced shader development pipeline
- **Target Audience**: Production applications and TypeScript developers
- **Key Features**:
  - Full TypeScript type safety
  - Custom merge strategy for shader code
  - Comprehensive error handling
  - Production-ready code structure
  - Advanced metadata usage

## 🎯 Primary Use Case: AI-Generated Visual Effects

All three examples revolve around the **AI-generated visual effects code** use case, which is Jigitty's primary target application:

- **Prompt-based generation**: Track how AI prompts evolve effect code
- **Branching variations**: Try different directions from the same starting point
- **Effect merging**: Combine successful features from different branches
- **History tracking**: View the full lineage of effect development
- **Metadata richness**: Store prompts, parameters, and performance metrics

## 🚀 Getting Started

Each example directory contains:
- Complete, runnable code (once Jigitty is implemented)
- `README.md` with setup and usage instructions
- Comments explaining key API patterns
- Clear TODOs marking where the library will plug in

## 🔑 Key API Patterns Demonstrated

Across all three examples, you'll see:

1. **Repository Initialization**
   - `Repository.init()` - Create new repository
   - `Repository.open()` - Open existing repository
   - Storage backend selection

2. **File Operations**
   - `writeFile()` - Write file to working directory
   - `readFile()` - Read current file contents
   - `deleteFile()` - Remove files
   - `listFiles()` - Browse directory structure

3. **Commit Workflow**
   - Automatic staging (no explicit `add` needed)
   - `commit(message)` - Create commits
   - `log()` - View history
   - Commit metadata for tracking prompts/parameters

4. **Branching**
   - `createBranch()` - Create new branches
   - `checkout()` - Switch branches
   - `listBranches()` - View all branches
   - `deleteBranch()` - Clean up branches

5. **Merging**
   - `merge(branchName)` - Merge branches
   - Fast-forward detection
   - Conflict handling
   - Custom merge strategies (TypeScript example)

6. **Tags**
   - `createTag()` - Mark important versions
   - `listTags()` - View all tags

7. **Configuration**
   - Author identity
   - Auto-staging preference
   - Custom merge strategies

## 📚 Documentation References

For complete API details, see:
- [docs/ARCHITECTURE_API.md](../docs/ARCHITECTURE_API.md) - Full API specification
- [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) - Overall architecture
- [PROBLEM_ANALYSIS.md](../PROBLEM_ANALYSIS.md) - Use case details

## ⚠️ Important Notes

1. **These are aspirational examples**: They show how Jigitty WILL work, but the library isn't implemented yet.

2. **Mock imports**: All examples use comments like `// TODO: import from 'jigitty'` where the actual library will be imported.

3. **API validation**: These examples helped validate the API design before implementation. Any issues discovered are documented in each example's README.

4. **Production readiness**: The TypeScript example shows production-quality patterns, while the simpler examples prioritize clarity and learning.

## 🎨 Visual Effects Context

The examples simulate a visual effects generation workflow:
- **Shaders**: GLSL fragment shader code
- **Configs**: JSON configuration for effects
- **Prompts**: AI prompts that generated the code
- **Metadata**: Generation parameters, timing, model info

This mirrors real-world use of Jigitty for managing AI-generated creative code.

## 📝 Next Steps

After reviewing these examples:
1. Identify any API design issues
2. Validate ergonomics and usability
3. Proceed with Jigitty implementation
4. Update examples to use the real library
5. Add more sophisticated examples as needed

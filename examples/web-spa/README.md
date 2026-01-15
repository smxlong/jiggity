# Web SPA Example - Visual Effects Prototype Manager

A simple single-page application demonstrating Jigitty usage in the browser with vanilla JavaScript. No build tools required!

## Overview

This example shows a minimal web interface for managing visual effect prototypes with version control. It demonstrates:

- Browser-based usage with IndexedDB storage
- Basic repository operations (init, commit, branch, merge)
- Simple file browser and commit history viewer
- Automatic staging workflow
- Clean, framework-free implementation

## Use Case

A visual effects artist experimenting with shader code can:
1. Create and edit shader files in the browser
2. Commit versions with descriptive messages
3. Create branches to try different variations
4. View commit history and file changes
5. Merge successful variations back together

## Features

- ✅ Initialize repository with IndexedDB storage
- ✅ Write/read shader files
- ✅ Commit changes with messages
- ✅ Create and switch branches
- ✅ View commit history
- ✅ Simple file browser
- ✅ Branch list and current branch display
- ✅ Basic merge operations

## File Structure

```
web-spa/
├── index.html    # Single-page app with embedded JS
├── app.js        # Application logic (separate for clarity)
└── README.md     # This file
```

## How to Run

### Option 1: Local File (Simple)
```bash
# Just open in browser
open index.html
```

### Option 2: Local Web Server (Recommended)
```bash
# Python 3
python3 -m http.server 8000

# Node.js
npx http-server

# Then visit http://localhost:8000/index.html
```

## Key API Patterns Demonstrated

### 1. Repository Initialization
```javascript
// Initialize with IndexedDB storage for browser
const repo = await Repository.init('visual-effects-v1', {
  storage: new IndexedDBStorage({ repoId: 'visual-effects-v1' }),
  author: { name: 'VFX Artist', email: 'artist@example.com' },
  autoStage: true
});
```

### 2. File Operations
```javascript
// Write shader file
await repo.writeFile('shaders/sparkle.glsl', shaderCode);

// Read file
const code = await repo.readFile('shaders/sparkle.glsl');

// List files
const files = await repo.listFiles();
```

### 3. Commit Workflow
```javascript
// Automatic staging - just commit
const hash = await repo.commit('Add sparkle effect');

// View history
const commits = await repo.log();
```

### 4. Branching
```javascript
// Create variation branch
await repo.createBranch('sparkle-variant');
await repo.checkout('sparkle-variant');

// Make changes on branch
await repo.writeFile('shaders/sparkle.glsl', modifiedCode);
await repo.commit('Increase sparkle intensity');

// Switch back
await repo.checkout('main');
```

### 5. Merging
```javascript
// Merge branch
const result = await repo.merge('sparkle-variant');

if (result.success) {
  console.log('Merged successfully!');
} else {
  console.log('Conflicts:', result.conflicts);
}
```

## Browser Storage

This example uses **IndexedDB** for persistence:
- Repository data persists across page reloads
- Each repository has a unique ID
- Storage is per-origin (standard browser security)
- Can clear storage via browser DevTools

## API Design Notes

### What Works Well
- Simple initialization with sensible defaults
- Automatic staging eliminates friction
- Clear separation between Repository and storage
- Async/await throughout is natural for browser

### Potential Improvements
- Could provide a helper for "open or init" pattern
- File listing could support filtering/patterns
- Commit objects could include file change summaries

## Future Enhancements

Once Jigitty is implemented, this example could add:
- Syntax highlighting for shader code
- Visual diff viewer for commits
- Branch visualization graph
- Drag-and-drop file upload
- Export repository as JSON
- Conflict resolution UI

## Notes

- **No Build Tools**: This example intentionally uses vanilla JS to show browser usage without webpack/vite
- **Module Script**: Uses `type="module"` for clean ES6 imports
- **IndexedDB**: Chosen for realistic browser persistence
- **Production Ready**: Add error boundaries and loading states for real apps

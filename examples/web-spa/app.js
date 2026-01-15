// TODO: Import from 'jigitty' once implemented
// import { Repository, IndexedDBStorage } from 'jigitty';

/**
 * Jigitty Web SPA - Visual Effects Manager
 * 
 * This application demonstrates browser-based usage of Jigitty with IndexedDB storage.
 * It provides a simple UI for managing visual effect shader files with full version control.
 * 
 * Key API Patterns Demonstrated:
 * - Repository.init() with IndexedDB storage
 * - File operations: writeFile, readFile, listFiles
 * - Automatic staging workflow
 * - Commit creation and history viewing
 * - Branch management: create, checkout, list
 * - Basic merge operations
 */

class JigittyApp {
    constructor() {
        this.repo = null;
        this.currentFile = null;
        this.repoId = 'visual-effects-v1';
    }

    /**
     * Initialize a new Jigitty repository with IndexedDB storage.
     * This is the entry point for browser-based apps.
     */
    async initRepo() {
        try {
            this.log('Initializing repository...', 'info');

            // TODO: Uncomment when Jigitty is implemented
            /*
            this.repo = await Repository.init(this.repoId, {
                // Use IndexedDB for browser persistence
                storage: new IndexedDBStorage({ 
                    repoId: this.repoId 
                }),
                author: {
                    name: 'VFX Artist',
                    email: 'artist@example.com',
                    timestamp: Date.now()
                },
                // Enable automatic staging (recommended for apps)
                autoStage: true,
                initialMessage: 'Initialize visual effects repository'
            });
            */

            // MOCK: Simulate repository initialization
            this.repo = {
                id: this.repoId,
                currentBranch: 'main',
                files: new Map(),
                commits: [],
                branches: new Map([['main', 'abc123']]),
                writeFile: async (path, content) => {
                    this.repo.files.set(path, content);
                },
                readFile: async (path) => {
                    return this.repo.files.get(path) || '';
                },
                listFiles: async () => {
                    return Array.from(this.repo.files.keys());
                },
                commit: async (message) => {
                    const hash = Math.random().toString(36).substr(2, 6);
                    const commit = {
                        hash,
                        message,
                        author: 'VFX Artist',
                        timestamp: new Date().toISOString(),
                        parents: this.repo.commits.length > 0 ? [this.repo.commits[0].hash] : []
                    };
                    this.repo.commits.unshift(commit);
                    return hash;
                },
                log: async () => {
                    return this.repo.commits;
                },
                listBranches: async () => {
                    return Array.from(this.repo.branches.keys());
                },
                getCurrentBranch: async () => {
                    return this.repo.currentBranch;
                },
                createBranch: async (name) => {
                    const currentHash = this.repo.commits[0]?.hash || 'abc123';
                    this.repo.branches.set(name, currentHash);
                },
                checkout: async (branchName) => {
                    this.repo.currentBranch = branchName;
                },
                merge: async (branchName) => {
                    return {
                        success: true,
                        type: 'merge-commit',
                        commitHash: 'merged-' + Math.random().toString(36).substr(2, 6)
                    };
                },
                hasChanges: async () => {
                    return false;
                }
            };

            this.log('✅ Repository initialized successfully!', 'success');
            document.getElementById('repo-name').textContent = this.repoId;
            
            await this.refreshAll();

        } catch (error) {
            this.log(`❌ Error initializing repository: ${error.message}`, 'error');
        }
    }

    /**
     * Save the current file to the working directory.
     * With autoStage=true, changes are automatically staged for commit.
     */
    async saveFile() {
        if (!this.repo) {
            this.log('❌ Initialize repository first', 'error');
            return;
        }

        const path = document.getElementById('file-path').value.trim();
        const content = document.getElementById('file-content').value;

        if (!path) {
            this.log('❌ Please enter a file path', 'error');
            return;
        }

        try {
            // Write file to repository working directory
            // With autoStage=true, this automatically stages the change
            await this.repo.writeFile(path, content);

            this.currentFile = path;
            this.log(`💾 Saved: ${path}`, 'success');

            // Update file list
            await this.refreshFileList();

            // Check for changes
            await this.updateStatus();

        } catch (error) {
            this.log(`❌ Error saving file: ${error.message}`, 'error');
        }
    }

    /**
     * Load a file from the working directory into the editor.
     */
    async loadFile() {
        if (!this.repo) {
            this.log('❌ Initialize repository first', 'error');
            return;
        }

        const path = document.getElementById('file-path').value.trim();
        
        if (!path) {
            this.log('❌ Please enter a file path', 'error');
            return;
        }

        try {
            const content = await this.repo.readFile(path);
            document.getElementById('file-content').value = content;
            this.currentFile = path;
            this.log(`📂 Loaded: ${path}`, 'success');

        } catch (error) {
            this.log(`❌ Error loading file: ${error.message}`, 'error');
        }
    }

    /**
     * Clear the editor for a new file.
     */
    newFile() {
        document.getElementById('file-path').value = '';
        document.getElementById('file-content').value = '';
        this.currentFile = null;
        this.log('📄 New file ready', 'info');
    }

    /**
     * Create a commit with staged changes.
     * With autoStage=true, all file changes are automatically included.
     */
    async commitChanges() {
        if (!this.repo) {
            this.log('❌ Initialize repository first', 'error');
            return;
        }

        const message = document.getElementById('commit-message').value.trim();

        if (!message) {
            this.log('❌ Please enter a commit message', 'error');
            return;
        }

        try {
            // Create commit with automatic staging
            // All writeFile() calls since last commit are included
            const commitHash = await this.repo.commit(message);

            this.log(`✅ Committed: ${commitHash.substring(0, 7)} - ${message}`, 'success');
            document.getElementById('commit-message').value = '';

            // Refresh UI
            await this.refreshHistory();
            await this.updateStatus();

        } catch (error) {
            this.log(`❌ Error committing: ${error.message}`, 'error');
        }
    }

    /**
     * Create a new branch from current HEAD.
     */
    async createBranch() {
        if (!this.repo) {
            this.log('❌ Initialize repository first', 'error');
            return;
        }

        const name = document.getElementById('new-branch-name').value.trim();

        if (!name) {
            this.log('❌ Please enter a branch name', 'error');
            return;
        }

        try {
            // Create branch from current HEAD
            await this.repo.createBranch(name);

            this.log(`🌿 Created branch: ${name}`, 'success');
            document.getElementById('new-branch-name').value = '';

            await this.refreshBranchList();

        } catch (error) {
            this.log(`❌ Error creating branch: ${error.message}`, 'error');
        }
    }

    /**
     * Switch to a different branch.
     */
    async checkoutBranch(branchName) {
        if (!this.repo) return;

        try {
            // Check for uncommitted changes
            const hasChanges = await this.repo.hasChanges();
            if (hasChanges) {
                const proceed = confirm('You have uncommitted changes. Commit or discard them first?');
                if (!proceed) return;
            }

            // Switch to branch
            await this.repo.checkout(branchName);

            this.log(`✅ Switched to branch: ${branchName}`, 'success');
            
            await this.refreshAll();

        } catch (error) {
            this.log(`❌ Error switching branch: ${error.message}`, 'error');
        }
    }

    /**
     * Merge current branch into main.
     */
    async mergeCurrentBranch() {
        if (!this.repo) {
            this.log('❌ Initialize repository first', 'error');
            return;
        }

        try {
            const currentBranch = await this.repo.getCurrentBranch();
            
            if (currentBranch === 'main') {
                this.log('❌ Already on main branch', 'error');
                return;
            }

            // Switch to main first
            await this.repo.checkout('main');

            // Merge the feature branch
            const result = await this.repo.merge(currentBranch);

            if (result.success) {
                if (result.type === 'fast-forward') {
                    this.log(`🔀 Fast-forward merge from ${currentBranch}`, 'success');
                } else if (result.type === 'merge-commit') {
                    this.log(`🔀 Merge commit created from ${currentBranch}`, 'success');
                }
            } else {
                // Handle conflicts
                this.log(`⚠️ Merge conflicts detected`, 'error');
                this.log(`Conflicts in: ${result.conflicts.map(c => c.path).join(', ')}`, 'error');
            }

            await this.refreshAll();

        } catch (error) {
            this.log(`❌ Error merging: ${error.message}`, 'error');
        }
    }

    /**
     * Refresh all UI components.
     */
    async refreshAll() {
        if (!this.repo) return;

        await Promise.all([
            this.refreshFileList(),
            this.refreshHistory(),
            this.refreshBranchList(),
            this.updateStatus()
        ]);
    }

    /**
     * Refresh the file list display.
     */
    async refreshFileList() {
        const fileList = document.getElementById('file-list');
        
        try {
            const files = await this.repo.listFiles();

            if (files.length === 0) {
                fileList.innerHTML = '<li style="color: #808080; padding: 8px;">No files yet</li>';
                return;
            }

            fileList.innerHTML = files.map(path => `
                <li class="file-item ${path === this.currentFile ? 'active' : ''}" 
                    onclick="app.selectFile('${path}')">
                    ${path}
                </li>
            `).join('');

        } catch (error) {
            this.log(`Error refreshing files: ${error.message}`, 'error');
        }
    }

    /**
     * Refresh commit history display.
     */
    async refreshHistory() {
        const commitList = document.getElementById('commit-list');

        try {
            const commits = await this.repo.log();

            if (commits.length === 0) {
                commitList.innerHTML = '<li style="color: #808080; padding: 8px;">No commits yet</li>';
                return;
            }

            commitList.innerHTML = commits.map(commit => `
                <li class="commit-item">
                    <div class="commit-hash">${commit.hash}</div>
                    <div class="commit-message">${commit.message}</div>
                    <div class="commit-author">${commit.author} - ${new Date(commit.timestamp).toLocaleString()}</div>
                </li>
            `).join('');

        } catch (error) {
            this.log(`Error refreshing history: ${error.message}`, 'error');
        }
    }

    /**
     * Refresh branch list display.
     */
    async refreshBranchList() {
        const branchList = document.getElementById('branch-list');

        try {
            const branches = await this.repo.listBranches();
            const currentBranch = await this.repo.getCurrentBranch();

            branchList.innerHTML = branches.map(name => `
                <li class="branch-item ${name === currentBranch ? 'current-branch' : ''}" 
                    onclick="app.checkoutBranch('${name}')">
                    <span class="branch-name">${name}</span>
                    ${name === currentBranch ? ' ✓' : ''}
                </li>
            `).join('');

        } catch (error) {
            this.log(`Error refreshing branches: ${error.message}`, 'error');
        }
    }

    /**
     * Update repository status display.
     */
    async updateStatus() {
        const currentBranch = await this.repo.getCurrentBranch();
        const hasChanges = await this.repo.hasChanges();

        document.getElementById('current-branch').textContent = currentBranch || '-';
        document.getElementById('repo-status').textContent = hasChanges ? 'Modified' : 'Clean';
    }

    /**
     * Select a file from the file list.
     */
    async selectFile(path) {
        document.getElementById('file-path').value = path;
        await this.loadFile();
    }

    /**
     * Log a message to the log panel.
     */
    log(message, type = 'info') {
        const logPanel = document.getElementById('log-panel');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        logPanel.insertBefore(entry, logPanel.firstChild);

        // Keep only last 50 entries
        while (logPanel.children.length > 50) {
            logPanel.removeChild(logPanel.lastChild);
        }
    }

    /**
     * Clear the log panel.
     */
    clearLog() {
        document.getElementById('log-panel').innerHTML = '';
        this.log('Log cleared', 'info');
    }
}

// Create global app instance
window.app = new JigittyApp();

// Add example shader on load
window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('file-content').value = `// Example: Simple sparkle shader
precision mediump float;

uniform float time;
uniform vec2 resolution;

void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    
    // Create sparkle effect
    float sparkle = sin(uv.x * 10.0 + time) * cos(uv.y * 10.0 + time);
    sparkle = pow(max(0.0, sparkle), 3.0);
    
    // Color
    vec3 color = vec3(0.5, 0.8, 1.0) * sparkle;
    
    gl_FragColor = vec4(color, 1.0);
}`;

    document.getElementById('file-path').value = 'shaders/sparkle.glsl';
});

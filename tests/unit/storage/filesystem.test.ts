/**
 * FilesystemStorage Tests
 * 
 * Tests for the Node.js filesystem-based persistent storage backend.
 */

import { testStorageBackend } from './storage.test.js';
import { FilesystemStorage } from '../../../src/storage/filesystem.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

// Run shared test suite with filesystem backend
testStorageBackend('FilesystemStorage', async () => {
  // Create unique temp directory for each test
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jigitty-test-'));
  const storage = new FilesystemStorage(tmpDir);
  await storage.initialize();
  
  // Clean up after test (hook into close)
  const originalClose = storage.close.bind(storage);
  (storage as any).close = async () => {
    await originalClose();
    await fs.rm(tmpDir, { recursive: true, force: true });
  };
  
  return storage;
});

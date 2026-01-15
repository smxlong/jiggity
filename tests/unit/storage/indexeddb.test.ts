/**
 * IndexedDBStorage Tests
 * 
 * Tests for the browser IndexedDB-based persistent storage backend.
 * Uses fake-indexeddb to test in Node.js environment.
 */

import { testStorageBackend } from './storage.test.js';
import { IndexedDBStorage } from '../../../src/storage/indexeddb.js';

// Setup fake-indexeddb for Node.js testing
import 'fake-indexeddb/auto';

let storageCounter = 0;

// Run shared test suite with IndexedDB backend
testStorageBackend('IndexedDBStorage', async () => {
  // Use unique repo ID for each test to avoid collisions
  const repoId = `test-repo-${Date.now()}-${storageCounter++}`;
  const storage = new IndexedDBStorage(repoId);
  await storage.initialize();
  
  return storage;
});

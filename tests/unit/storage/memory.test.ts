/**
 * InMemoryStorage Tests
 * 
 * Tests for the in-memory volatile storage backend.
 */

import { testStorageBackend } from './storage.test.js';
import { InMemoryStorage } from '../../../src/storage/memory.js';

// Run shared test suite
testStorageBackend('InMemoryStorage', async () => {
  return new InMemoryStorage();
});

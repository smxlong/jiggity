import { describe, it, expect } from '@jest/globals';

describe('Infrastructure Smoke Test', () => {
  it('should run TypeScript tests with Jest', () => {
    expect(true).toBe(true);
  });

  it('should support async/await', async () => {
    const result = await Promise.resolve(42);
    expect(result).toBe(42);
  });

  it('should have proper ESM support', () => {
    // If this test runs, ESM is working
    expect(typeof describe).toBe('function');
    expect(typeof it).toBe('function');
    expect(typeof expect).toBe('function');
  });
});

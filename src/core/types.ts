/**
 * Branded type for SHA-256 hashes to prevent string confusion.
 * A SHA-256 hash is always a 64-character lowercase hex string.
 */
export type SHA256Hash = string & { readonly __brand: 'SHA256Hash' };

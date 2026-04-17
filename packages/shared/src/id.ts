/**
 * Tiny, dependency-free ID generator. Not cryptographically secure — it's
 * sufficient for scene-local IDs that only need to be unique per document.
 */

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function makeId(prefix: string = 'id', length: number = 10): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `${prefix}_${out}`;
}

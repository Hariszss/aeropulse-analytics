/** Unambiguous characters (no 0/O, 1/I/L), as in airline record locators. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const REFERENCE_LENGTH = 6;
export const REFERENCE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

export type RandomBytes = (n: number) => Uint8Array;

const cryptoBytes: RandomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

/**
 * A simulated booking reference. Random, not globally unique: without a backend there is no
 * registry to check against (about 887 million combinations).
 */
export function generateBookingReference(randomBytes: RandomBytes = cryptoBytes): string {
  // Rejection sampling avoids modulo bias: accept only bytes below the largest multiple of the alphabet size.
  const limit = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < REFERENCE_LENGTH) {
    for (const byte of randomBytes(REFERENCE_LENGTH)) {
      if (byte < limit && out.length < REFERENCE_LENGTH) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return out;
}

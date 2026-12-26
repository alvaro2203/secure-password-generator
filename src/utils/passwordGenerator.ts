/**
 * Password Generation Utility
 *
 * Provides cryptographically secure password generation using the Web Crypto API
 * with rejection sampling (zero modulo bias) and guaranteed character-set inclusion.
 */

export interface PasswordOptions {
  length: number;
  includeNumbers: boolean;
  includeSpecialChars: boolean;
  includeUppercase: boolean;
  includeLowercase?: boolean; // Always true by default
  avoidAmbiguous?: boolean;
}

/**
 * Character sets used for password generation
 */
export const CHARACTER_SETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?'
} as const;

export const AMBIGUOUS_CHARACTERS = '0Oo1lIiL';

function filterAmbiguousCharacters(characters: string): string {
  return [...characters]
    .filter((char) => !AMBIGUOUS_CHARACTERS.includes(char))
    .join('');
}

const UINT32_RANGE = 0x1_0000_0000; // 2^32

/**
 * Retrieves a Web Crypto API instance capable of getRandomValues().
 * Throws explicitly instead of falling back to insecure Math.random().
 */
function getSecureCrypto(): Crypto {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error(
      'Secure password generation requires the Web Crypto API, which is unavailable in this browser or context.'
    );
  }
  return cryptoApi;
}

/**
 * Generates a strictly uniform cryptographically secure integer in [0, max - 1]
 * using rejection sampling to eliminate modulo bias.
 */
function getSecureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > UINT32_RANGE) {
    throw new RangeError(`max must be an integer between 1 and ${UINT32_RANGE}`);
  }

  if (max === 1) {
    return 0;
  }

  const cryptoApi = getSecureCrypto();
  const buffer = new Uint32Array(1);
  // Reject values in the incomplete upper bucket so every remainder occurs equally often
  const limit = UINT32_RANGE - (UINT32_RANGE % max);

  let randomValue: number;
  do {
    cryptoApi.getRandomValues(buffer);
    randomValue = buffer[0];
  } while (randomValue >= limit);

  return randomValue % max;
}

/**
 * Returns the list of active character sets based on the provided options.
 */
function getActiveCharacterSets(options: PasswordOptions): string[] {
  const avoidAmbiguous = options.avoidAmbiguous !== false;
  const sets: string[] = [
    avoidAmbiguous
      ? filterAmbiguousCharacters(CHARACTER_SETS.lowercase)
      : CHARACTER_SETS.lowercase
  ]; // Always include lowercase

  if (options.includeUppercase) {
    sets.push(
      avoidAmbiguous
        ? filterAmbiguousCharacters(CHARACTER_SETS.uppercase)
        : CHARACTER_SETS.uppercase
    );
  }

  if (options.includeNumbers) {
    sets.push(
      avoidAmbiguous
        ? filterAmbiguousCharacters(CHARACTER_SETS.numbers)
        : CHARACTER_SETS.numbers
    );
  }

  if (options.includeSpecialChars) {
    sets.push(CHARACTER_SETS.specialChars);
  }

  return sets;
}

/**
 * Shuffles an array in a new copy using the Fisher-Yates algorithm
 * backed by rejection-sampled CSPRNG indices.
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = getSecureRandomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Generates a cryptographically secure password based on the provided options.
 *
 * Algorithm:
 * 1. Collect active character sets and build the combined pool
 * 2. Pick one guaranteed character from each active set (no positional overwrites)
 * 3. Fill remaining length uniformly from the combined pool
 * 4. Shuffle all characters with Fisher-Yates
 */
export function generatePassword(options: PasswordOptions): string {
  if (!Number.isInteger(options.length) || options.length < 1) {
    throw new Error('Password length must be at least 1');
  }

  if (options.length > 128) {
    throw new Error('Password length cannot exceed 128 characters');
  }

  const activeSets = getActiveCharacterSets(options);
  const characterPool = activeSets.join('');

  // Pick one required character per enabled set
  const requiredChars = activeSets.map(
    (set) => set[getSecureRandomInt(set.length)]
  );

  // If caller requests fewer chars than active sets (e.g. length 1-3 programmatically),
  // shuffle the required pool and take only the requested length
  if (options.length < requiredChars.length) {
    return shuffleArray(requiredChars).slice(0, options.length).join('');
  }

  const password: string[] = [...requiredChars];

  // Fill remaining characters uniformly from the full pool
  for (let i = requiredChars.length; i < options.length; i++) {
    password.push(characterPool[getSecureRandomInt(characterPool.length)]);
  }

  // Shuffle so guaranteed characters are uniformly distributed across all positions
  return shuffleArray(password).join('');
}

/**
 * Validates password generation options
 */
export function validatePasswordOptions(
  options: PasswordOptions
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (options.length < 4) {
    errors.push('Password length should be at least 4 characters for security');
  }

  if (options.length > 128) {
    errors.push('Password length cannot exceed 128 characters');
  }

  if (
    !options.includeNumbers &&
    !options.includeSpecialChars &&
    !options.includeUppercase
  ) {
    errors.push(
      'At least one additional character type should be selected for stronger security'
    );
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/constants";

/**
 * Client-side mirror of the server `passwordSchema` (src/lib/validation.ts):
 * 8–72 characters with at least one letter and one digit. The server remains
 * the source of truth; this only gives instant, specific feedback.
 */
export const PASSWORD_HINT = `At least ${PASSWORD_MIN_LENGTH} characters, including a letter and a number.`;

const HAS_LETTER = /[A-Za-z]/;
const HAS_DIGIT = /[0-9]/;

/** Returns the first policy violation for `password`, or `null` when valid. */
export function getPasswordError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MAX_LENGTH} characters or less.`;
  }
  if (!HAS_LETTER.test(password)) {
    return "Password must contain at least one letter.";
  }
  if (!HAS_DIGIT.test(password)) {
    return "Password must contain at least one number.";
  }
  return null;
}

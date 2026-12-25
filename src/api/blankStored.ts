import { getErrorMessage } from '@/utils/errorMessage';

/**
 * The API checks the whole stored object again on every PATCH, also the fields that were not sent. The pfSense
 * web interface stores `''` for "not set", which the API refuses for most fields ("cannot be empty").
 */

/** The fields of `names` that are stored as `''`. Only for fields that take null, which means the same. */
export const blankFields = (raw: Record<string, unknown>, names: string[]): string[] => names.filter((name) => raw[name] === '');

/** What a PATCH has to carry so the blanks are accepted; put the user's changes after it. */
export const clearBlanks = (names: string[]): Record<string, null> => Object.fromEntries(names.map((name) => [name, null]));

const NO_VALUE = /^Field `(\w+)` (?:cannot be empty|is required)\.$/;

/**
 * For stored blanks that cannot be corrected here: when the API refuses `request` because one of the fields in
 * `advice` has no value, the error says what the user can do about it. Every other error is passed on as it is.
 */
export async function adviseOnBlank<T>(request: Promise<T>, advice: Record<string, string>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    const field = NO_VALUE.exec(getErrorMessage(error, ''))?.[1];
    if (field && Object.hasOwn(advice, field)) throw new Error(advice[field], { cause: error });
    throw error;
  }
}

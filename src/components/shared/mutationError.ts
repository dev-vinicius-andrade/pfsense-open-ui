import { useEffect, useRef } from 'react';
import { getErrorMessage } from '@/utils/errorMessage';

export interface MutationErrorInfo {
  /** The reason the API gave, or the transport error when there is no response body. */
  message: string;
  /** Set when the API refused because a pfSense package (e.g. pfSense-pkg-Cron) is not installed. */
  missingPackage?: string;
}

// pfSense REST API v2: "The requested action requires the 'pfSense-pkg-Cron' package but it is not installed."
const MISSING_PACKAGE = /requires the\s+['"`\u2018\u2019]?([\w.+-]+)['"`\u2018\u2019]?\s+package but it is not installed/i;

/** Turns a failed mutation's error into what a dialog should say; null when there is no error. */
export function describeMutationError(error: unknown): MutationErrorInfo | null {
  if (!error) return null;
  const fallback = (error as { message?: unknown }).message;
  const message = getErrorMessage(error, typeof fallback === 'string' && fallback ? fallback : 'Request failed');
  const missingPackage = MISSING_PACKAGE.exec(message)?.[1];
  return missingPackage ? { message, missingPackage } : { message };
}

interface Resettable {
  reset: () => void;
}

/**
 * Clears the given mutations each time a dialog opens, so a reason shown for an earlier failed save
 * does not greet the user the next time the dialog opens.
 */
export function useResetMutationsOnOpen(open: boolean, ...mutations: Resettable[]) {
  const latest = useRef(mutations);
  latest.current = mutations;
  useEffect(() => {
    if (open) latest.current.forEach((m) => m.reset());
  }, [open]);
}

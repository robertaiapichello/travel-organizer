import { LOGIN_LABELS } from '../../shared/labels.constants';

/** The `code` of a Firebase Auth error ("auth/..."), or undefined for any other value. */
export function authErrorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

/**
 * Codes that would tell whether an account exists (or its state). They are all
 * reported as "wrong credentials", never told apart.
 */
const CREDENTIAL_CODES = new Set([
  'auth/invalid-credential',
  'auth/invalid-login-credentials',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-email',
  'auth/user-disabled',
  'auth/missing-password',
]);

const TOO_MANY_CODES = new Set(['auth/too-many-requests']);
const NETWORK_CODES = new Set(['auth/network-request-failed', 'auth/timeout']);

/** Italian message for a failed sign-in. */
export function loginErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  if (code && CREDENTIAL_CODES.has(code)) {
    return LOGIN_LABELS.wrongCredentials;
  }
  if (code && TOO_MANY_CODES.has(code)) {
    return LOGIN_LABELS.tooManyAttempts;
  }
  if (code && NETWORK_CODES.has(code)) {
    return LOGIN_LABELS.networkError;
  }
  return LOGIN_LABELS.genericError;
}

/**
 * Italian message for a failed password reset request, or null when the user must see
 * the same generic confirmation as on success: an unknown or disabled account must look
 * exactly like an existing one.
 */
export function passwordResetErrorMessage(error: unknown): string | null {
  const code = authErrorCode(error);
  if (code && CREDENTIAL_CODES.has(code)) {
    return null;
  }
  if (code && TOO_MANY_CODES.has(code)) {
    return LOGIN_LABELS.tooManyAttempts;
  }
  if (code && NETWORK_CODES.has(code)) {
    return LOGIN_LABELS.networkError;
  }
  return LOGIN_LABELS.resetFailed;
}

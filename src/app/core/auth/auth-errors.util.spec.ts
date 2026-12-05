import { LOGIN_LABELS } from '../../shared/labels.constants';
import { authErrorCode, loginErrorMessage, passwordResetErrorMessage } from './auth-errors.util';
import { authError } from './fake-auth-sdk.fixture';

describe('auth error mapping', () => {
  it('reads the code of Firebase errors only', () => {
    expect(authErrorCode(authError('auth/too-many-requests'))).toBe('auth/too-many-requests');
    expect(authErrorCode(new Error('x'))).toBeUndefined();
    expect(authErrorCode({ code: 42 })).toBeUndefined();
    expect(authErrorCode(null)).toBeUndefined();
    expect(authErrorCode('auth/too-many-requests')).toBeUndefined();
  });

  describe('login', () => {
    it('reports every credential problem with the same message', () => {
      for (const code of [
        'auth/invalid-credential',
        'auth/invalid-login-credentials',
        'auth/wrong-password',
        'auth/user-not-found',
        'auth/invalid-email',
        'auth/user-disabled',
      ]) {
        expect(loginErrorMessage(authError(code))).toBe(LOGIN_LABELS.wrongCredentials);
      }
    });

    it('maps too many attempts, network errors and anything else', () => {
      expect(loginErrorMessage(authError('auth/too-many-requests'))).toBe(
        LOGIN_LABELS.tooManyAttempts,
      );
      expect(loginErrorMessage(authError('auth/network-request-failed'))).toBe(
        LOGIN_LABELS.networkError,
      );
      expect(loginErrorMessage(authError('auth/api-key-not-valid'))).toBe(
        LOGIN_LABELS.genericError,
      );
      expect(loginErrorMessage(new Error('boom'))).toBe(LOGIN_LABELS.genericError);
    });
  });

  describe('password reset', () => {
    it('never tells whether the account exists', () => {
      for (const code of ['auth/user-not-found', 'auth/invalid-email', 'auth/user-disabled']) {
        expect(passwordResetErrorMessage(authError(code))).toBeNull();
      }
    });

    it('maps too many attempts, network errors and anything else', () => {
      expect(passwordResetErrorMessage(authError('auth/too-many-requests'))).toBe(
        LOGIN_LABELS.tooManyAttempts,
      );
      expect(passwordResetErrorMessage(authError('auth/network-request-failed'))).toBe(
        LOGIN_LABELS.networkError,
      );
      expect(passwordResetErrorMessage(new Error('boom'))).toBe(LOGIN_LABELS.resetFailed);
    });
  });
});

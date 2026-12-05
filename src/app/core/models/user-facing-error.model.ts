/**
 * An error whose message is Italian UI text (from labels.constants.ts) and can be shown
 * to the user as is, instead of the generic "Operazione non riuscita".
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingError';
  }
}

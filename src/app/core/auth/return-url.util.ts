/** Where the app goes after login when no page was requested. */
export const DEFAULT_AUTHENTICATED_URL = '/trips';

/**
 * The page to open after login: `url` when it is an in-app path, otherwise the trip list.
 * Rejects absolute and protocol-relative URLs ("https://…", "//evil.example",
 * "/\\evil.example") so the query parameter cannot redirect outside the app, and the
 * login page itself.
 */
export function safeReturnUrl(url: string | null | undefined): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) {
    return DEFAULT_AUTHENTICATED_URL;
  }
  if (url === '/login' || url.startsWith('/login?') || url.startsWith('/login/')) {
    return DEFAULT_AUTHENTICATED_URL;
  }
  return url;
}

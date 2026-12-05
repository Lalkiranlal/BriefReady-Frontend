/**
 * Returns the relative API endpoint path, proxied server-side via `/api/[...path]`
 * using `BACKEND_URL` from the environment.
 */
export function getApiUrl(path: string): string {
  return path;
}

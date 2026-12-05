/**
 * Returns the API endpoint URL:
 * - On localhost, calls the local backend directly on :4000 (avoids sandboxed server-proxy EPERM).
 * - On deployed hosts (e.g. Vercel), uses `/api/...` proxied server-side via `BACKEND_URL`.
 */
export function getApiUrl(path: string): string {
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return `http://localhost:4000${path}`;
  }
  return path;
}

/**
 * Returns the API endpoint URL:
 * - On localhost (dev), calls the local Express backend directly on :4000.
 * - On deployed hosts (e.g. Vercel), uses relative `/api/...` proxied via Next.js rewrites (`BACKEND_URL`).
 */
export function getApiUrl(path: string): string {
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return `http://localhost:4000${path}`;
  }
  return path;
}

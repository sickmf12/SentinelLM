/**
 * Client API Key Storage Service for Gateway Playground
 * Preserves active client API key across sessions and views,
 * supporting both configured primary gateway keys and manually entered client keys.
 */

const STORAGE_KEY = 'sentinel_gateway_client_api_key';

export function getStoredClientApiKey(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredClientApiKey(key: string): void {
  try {
    const clean = (key || '').trim();
    if (clean) {
      sessionStorage.setItem(STORAGE_KEY, clean);
      localStorage.setItem(STORAGE_KEY, clean);
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearStoredClientApiKey(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

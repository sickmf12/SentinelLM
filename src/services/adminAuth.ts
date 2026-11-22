/**
 * In-Memory Management Authentication Service
 * Strictly maintains management token in memory closure only.
 * Never writes to localStorage, sessionStorage, cookies, or indexedDB.
 */

let _managementToken = '';

export function getManagementToken(): string {
  return _managementToken;
}

export function setManagementToken(token: string): void {
  _managementToken = (token || '').trim();
  if (_managementToken) {
    window.dispatchEvent(new CustomEvent('sentinel-admin-authorized'));
  }
}

export function clearManagementToken(): void {
  _managementToken = '';
  window.dispatchEvent(new CustomEvent('sentinel-admin-unauthorized'));
}

export function isManagementAuthenticated(): boolean {
  return Boolean(_managementToken);
}

/**
 * Centralized adminFetch helper.
 * Automatically attaches Authorization header if token is in memory.
 * Emits 'sentinel-admin-unauthorized' event on HTTP 401.
 */
export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});

  if (_managementToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${_managementToken}`);
  }

  const response = await fetch(input, {
    ...init,
    headers,
  });

  if (response.status === 401) {
    window.dispatchEvent(new CustomEvent('sentinel-admin-unauthorized'));
  }

  return response;
}

/**
 * Verifies candidate management token against GET /api/auth/admin/verify.
 */
export async function verifyAdminToken(candidateToken: string): Promise<{ success: boolean; message?: string }> {
  const clean = (candidateToken || '').trim();
  if (!clean) {
    return { success: false, message: 'Management key cannot be empty.' };
  }

  try {
    const res = await fetch('/api/auth/admin/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${clean}`,
      },
    });

    if (res.ok) {
      setManagementToken(clean);
      return { success: true };
    }

    return {
      success: false,
      message: 'Invalid management key. Access denied.',
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Network error verifying management key.',
    };
  }
}

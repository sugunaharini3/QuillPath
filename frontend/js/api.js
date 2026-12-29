// QuillPath API client wrapper

const TOKEN_KEY = 'qp_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, { method = 'GET', body = null, isForm = false } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(path, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });

  if (res.status === 401 && !path.startsWith('/api/auth/login')) {
    setToken('');
    window.dispatchEvent(new CustomEvent('qp:unauthorized'));
    const err = await res.json().catch(() => ({ detail: 'Session expired' }));
    throw new Error(err.detail || 'Please sign in again.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    const err = contentType.includes('application/json')
      ? await res.json().catch(() => ({ detail: 'Request failed' }))
      : { detail: `Request failed (${res.status})` };
    throw new Error(err.detail || 'Something went wrong.');
  }

  if (contentType.includes('application/json')) return res.json();
  return res.text();
}

export async function downloadWithAuth(path, filename) {
  const headers = {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(path, { headers });
  if (!res.ok) throw new Error('Export failed.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

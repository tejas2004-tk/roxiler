export async function request(path, { method = 'GET', data, signal } = {}) {
  const response = await fetch('/api' + path, {
    method,
    signal,
    ...(method !== 'GET' && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data ?? {}),
    }),
  });

  if (response.status === 204) return;
  const isJson = response.headers.get('Content-Type')?.includes('application/json');
  const result = isJson ? await response.json() : {};

  if (!response.ok) {
    const error = new Error(result.message || 'The service is unavailable. Try again in a moment.');
    error.status = response.status;
    error.fields = result.fields;
    if (error.status === 401 && !['/auth/me', '/auth/login'].includes(path)) {
      window.dispatchEvent(new Event('ratings:session-expired'));
    }
    throw error;
  }
  if (!isJson) throw new Error('The service returned an unexpected response.');
  return result;
}

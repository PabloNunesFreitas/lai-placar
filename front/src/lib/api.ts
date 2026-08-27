export const API_BASE = import.meta.env.VITE_API_URL ?? ''

export function getToken() { return localStorage.getItem('placar.token') ?? '' }
export function setToken(t: string) { localStorage.setItem('placar.token', t) }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-admin-token': getToken(), ...(init.headers ?? {}) },
  })
  if (!res.ok) {
    let msg = `${res.status}`
    try { const j = await res.json(); msg = typeof j.error === 'string' ? j.error : JSON.stringify(j.error) } catch { /* sem corpo */ }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

import axios from 'axios';

const api = axios.create({
  baseURL: '',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isHandlingUnauthorized = false;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (
      typeof window !== 'undefined' &&
      axios.isAxiosError(error) &&
      error.response?.status === 401
    ) {
      const url = error.config?.url || '';
      if (
        !url.includes('/api/auth/login') &&
        !url.includes('/api/auth/logout') &&
        !url.includes('/api/auth/me') &&
        window.location.pathname !== '/login' &&
        !isHandlingUnauthorized
      ) {
        isHandlingUnauthorized = true;
        try {
          const check = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include',
            cache: 'no-store',
          });
          if (check.status === 401) {
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(
              () => undefined
            );
            window.location.replace('/login');
            return Promise.reject(error);
          }
        } catch {
          // Network blip — do not log the user out
        } finally {
          isHandlingUnauthorized = false;
        }
      }
    }
    return Promise.reject(error);
  }
);

export async function apiFetcher<T = unknown>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await api.get<T>(url, { signal });
  return res.data;
}

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; message?: string } | undefined;
    if (data?.error) return data.error;
    if (data?.message) return data.message;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export default api;

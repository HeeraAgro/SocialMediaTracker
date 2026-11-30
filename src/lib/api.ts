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
  (error) => {
    if (
      typeof window !== 'undefined' &&
      axios.isAxiosError(error) &&
      error.response?.status === 401
    ) {
      const url = error.config?.url || '';
      if (
        !url.includes('/api/auth/login') &&
        !url.includes('/api/auth/logout') &&
        window.location.pathname !== '/login' &&
        !isHandlingUnauthorized
      ) {
        isHandlingUnauthorized = true;
        fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
          .catch(() => undefined)
          .finally(() => {
            window.location.replace('/login');
          });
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

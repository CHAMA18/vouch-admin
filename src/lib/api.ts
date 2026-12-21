import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function errorMessage(error: unknown): string {
  if (isAbortError(error)) return '';
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  skipAuthEvent?: boolean;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, skipAuthEvent = false } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  let payload: BodyInit | undefined;

  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: payload,
      credentials: 'same-origin',
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('Cannot reach the Vouch API. Check your connection and try again.', 0);
  }

  const contentType = response.headers.get('content-type') || '';
  let data: unknown = null;
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    data = await response.text().catch(() => '');
  }

  if (!response.ok) {
    let message = 'Something went wrong. Please try again.';
    if (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string') {
      message = (data as { error: string }).error;
    }
    if (response.status === 401 && !skipAuthEvent && !path.includes('/auth/login')) {
      window.dispatchEvent(new Event('vouch-admin-unauthorized'));
    }
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function useDebouncedValue<T>(value: T, delay = 280): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useResource<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(path));
  const [error, setError] = useState<Error | null>(null);
  const [tick, setTick] = useState(0);
  const lastPath = useRef<string | null>(null);
  const hasData = useRef(false);

  useEffect(() => {
    if (!path) {
      hasData.current = false;
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }
    let active = true;
    const pathChanged = lastPath.current !== path;
    if (pathChanged) {
      lastPath.current = path;
      hasData.current = false;
      setData(null);
    }
    setLoading(true);
    setError(null);
    api<T>(path)
      .then((result) => {
        if (!active) return;
        hasData.current = true;
        setData(result);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || isAbortError(err)) return;
        setError(err instanceof Error ? err : new Error('Request failed.'));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, tick]);

  const refresh = useCallback(() => setTick((value) => value + 1), []);
  const update = useCallback((updater: (current: T) => T) => {
    setData((current) => (current === null ? current : updater(current)));
  }, []);

  return { data, loading, error, refresh, update, hasLoaded: hasData.current };
}

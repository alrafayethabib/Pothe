export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const API_URL_STORAGE_KEY = 'pothe_api_base_url';

function isNativePlatform(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getApiBaseUrl(): string {
  try {
    const override = globalThis.localStorage?.getItem(API_URL_STORAGE_KEY)?.trim();
    if (override) {
      return override.replace(/\/+$/, '');
    }
  } catch {
    // ignore storage access issues
  }

  const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envUrl = viteEnv?.VITE_API_BASE_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  return isNativePlatform() ? 'http://10.0.2.2:4000/api/v1' : 'http://localhost:4000/api/v1';
}

export function setApiBaseUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  try {
    if (cleaned) {
      globalThis.localStorage?.setItem(API_URL_STORAGE_KEY, cleaned);
    } else {
      globalThis.localStorage?.removeItem(API_URL_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

async function probeHealth(apiBaseUrl: string, timeoutMs = 2500): Promise<boolean> {
  const healthUrl = apiBaseUrl.replace(/\/api\/v1\/?$/, '') + '/api/health';
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(healthUrl, {
      method: 'GET',
      ...(controller ? { signal: controller.signal } : {}),
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function testApiConnection(
  candidateUrl?: string
): Promise<{ ok: boolean; url: string; message: string }> {
  const target = (candidateUrl || getApiBaseUrl()).trim().replace(/\/+$/, '');
  const ok = await probeHealth(target, 4000);
  return {
    ok,
    url: target,
    message: ok
      ? `Connected to ${target}`
      : `Could not reach ${target}/health (check backend server & network)`,
  };
}

async function tryAutoDiscoverNativeBaseUrl(failedUrl: string): Promise<string | null> {
  if (!isNativePlatform()) return null;
  const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envUrl = viteEnv?.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');

  const candidates = [
    envUrl,
    'http://10.0.2.2:4000/api/v1',
    'http://127.0.0.1:4000/api/v1',
    'http://localhost:4000/api/v1',
  ].filter((c): c is string => Boolean(c) && c !== failedUrl);

  for (const candidate of candidates) {
    if (await probeHealth(candidate, 2500)) {
      setApiBaseUrl(candidate);
      return candidate;
    }
  }
  return null;
}

let tokenProvider: ((forceRefresh?: boolean) => Promise<string | null>) | null = null;

export function registerTokenProvider(
  provider: (forceRefresh?: boolean) => Promise<string | null>
): void {
  tokenProvider = provider;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean; retryOnAuth?: boolean; retryOnNetwork?: boolean } = {}
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const {
    auth = true,
    retryOnAuth = true,
    retryOnNetwork = true,
    headers,
    ...fetchOpts
  } = options;
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string> | undefined),
  };

  if (auth && tokenProvider) {
    const token = await tokenProvider(false);
    if (token) {
      mergedHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, { ...fetchOpts, headers: mergedHeaders });
  } catch (err) {
    if (retryOnNetwork) {
      const discovered = await tryAutoDiscoverNativeBaseUrl(baseUrl);
      if (discovered) {
        return apiRequest<T>(path, { ...options, retryOnNetwork: false });
      }
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      err instanceof Error
        ? `Cannot reach server (${baseUrl}): ${err.message}`
        : `Cannot reach server (${baseUrl})`
    );
  }

  if (response.status === 401 && auth && retryOnAuth && tokenProvider) {
    const refreshed = await tokenProvider(true);
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retryOnAuth: false });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(response.status, 'HTTP_ERROR', text || response.statusText);
    }
    return { data: text as unknown as T };
  }

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || payload.success === false) {
    throw new ApiError(
      response.status,
      payload.error?.code || 'API_ERROR',
      payload.error?.message || `Request failed (${response.status})`,
      payload.error?.details
    );
  }

  return { data: payload.data, meta: payload.meta };
}

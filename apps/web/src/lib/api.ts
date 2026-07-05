const API_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '');

interface RequestOptions extends RequestInit {
  token?: string;
  timeout?: number;
}

class ApiError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let unauthorizedNotified = false;

function notifyUnauthorized(): void {
  if (typeof window === 'undefined' || unauthorizedNotified) return;
  unauthorizedNotified = true;
  window.dispatchEvent(new CustomEvent('ssg:unauthorized'));
  window.setTimeout(() => {
    unauthorizedNotified = false;
  }, 3000);
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { token, timeout = 120000, ...fetchOptions } = options;
  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(fetchOptions.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });

    clearTimeout(timer);

    const contentType = response.headers.get('content-type') || '';
    let data: { success?: boolean; error?: string; data?: unknown; message?: string } = {};

    if (contentType.includes('application/json')) {
      data = await response.json();
    } else if (!response.ok) {
      throw new ApiError(`Server error (${response.status})`, response.status);
    }

    if (!response.ok) {
      if (response.status === 401) notifyUnauthorized();
      throw new ApiError(data.error || data.message || `Request failed (${response.status})`, response.status);
    }

    return data as T;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new ApiError('Request timed out. Large uploads may take longer — please wait and try again.');
    }
    if (err instanceof TypeError && (err as Error).message === 'Failed to fetch') {
      throw new ApiError('Cannot connect to server. Make sure the API is running (npm run dev).');
    }
    throw err;
  }
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ success: boolean; data: { token: string; email: string; expires_at: number } }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify({ email, password }) }
      ),
    logout: (token: string) => request('/api/auth/logout', { method: 'POST', token }),
    me: (token: string) => request<{ success: boolean; data: { email: string } }>('/api/auth/me', { token }),
  },

  dashboard: {
    getStats: (token: string) =>
      request<{ success: boolean; data: Record<string, number> }>('/api/stats', { token }),
    getActivities: (token: string) =>
      request<{ success: boolean; data: unknown[] }>('/api/activities', { token }),
    getEvents: (token: string, page = 1) =>
      request<{ success: boolean; data: unknown[]; total: number }>(`/api/events?page=${page}`, { token }),
    getEvent: (token: string, id: string) =>
      request<{ success: boolean; data: unknown }>(`/api/events/${id}`, { token }),
    createEvent: (token: string, formData: FormData) =>
      request<{ success: boolean; data: unknown; message?: string }>('/api/events', {
        method: 'POST',
        body: formData,
        token,
        timeout: 300000,
      }),
    publishEvent: (token: string, id: string) =>
      request<{ success: boolean; data: unknown; message?: string }>(`/api/events/${id}/publish`, {
        method: 'POST',
        token,
      }),
    deleteEvent: (token: string, id: string) =>
      request(`/api/events/${id}`, { method: 'DELETE', token }),
    updateEvent: (token: string, id: string, formData: FormData) =>
      request<{ success: boolean; data: unknown; message?: string }>(`/api/events/${id}`, {
        method: 'PUT',
        body: formData,
        token,
        timeout: 120000,
      }),
    getEventMedia: (token: string, id: string, page = 1, type?: string) =>
      request<{ success: boolean; data: unknown[]; total: number; has_more: boolean }>(
        `/api/events/${id}/media?page=${page}${type ? `&type=${type}` : ''}`,
        { token }
      ),
    getAnalytics: (token: string) =>
      request<{ success: boolean; data: Record<string, number> }>('/api/analytics', { token }),
    getEventAnalytics: (token: string, eventId: string) =>
      request<{ success: boolean; data: Record<string, unknown> }>(`/api/analytics/${eventId}`, { token }),
    getSettings: (token: string) =>
      request<{ success: boolean; data: unknown }>('/api/settings', { token }),
    updateSettings: (token: string, settings: Record<string, unknown>) =>
      request<{ success: boolean; data: unknown }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
        token,
      }),
  },

  gallery: {
    getEvent: (clientSlug: string, eventSlug: string) =>
      request<{ success: boolean; data: unknown }>(`/api/gallery/${clientSlug}/${eventSlug}`),
    getMedia: (clientSlug: string, eventSlug: string, page = 1, type?: string) =>
      request<{ success: boolean; data: unknown[]; total: number; has_more: boolean }>(
        `/api/gallery/${clientSlug}/${eventSlug}/media?page=${page}${type ? `&type=${type}` : ''}`
      ),
    track: (clientSlug: string, eventSlug: string, data: Record<string, unknown>) =>
      request(`/api/gallery/${clientSlug}/${eventSlug}/track`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },
};

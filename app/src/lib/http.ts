/** Small fetch wrapper for the app's own JSON APIs, with a timeout and readable errors. */

export class ApiError extends Error {
  status: number;
  /** Field → message, as sent by the server (Laravel sends arrays, the form portal plain strings). */
  errors: Record<string, string>;
  code?: string;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
    this.code = typeof data.code === 'string' ? data.code : undefined;
    this.errors = {};
    const raw = data.errors;
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        this.errors[k] = Array.isArray(v) ? String(v[0] ?? '') : String(v ?? '');
      }
    }
  }

  /** True when the request never reached the server (no internet, DNS, timeout). */
  get offline(): boolean {
    return this.status === 0;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;          // plain object → JSON; FormData → multipart
  token?: string | null;
  timeoutMs?: number;
};

export async function request<T>(url: string, opts: Options = {}): Promise<T> {
  if (opts.body instanceof FormData) return upload<T>(url, opts.body, opts);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Encoding': 'identity' };
  // ICCR's web server answers PATCH and DELETE with "403 Forbidden", so they travel as POST with the
  // real method in "_method", which Laravel understands.
  const hidden = opts.method === 'PATCH' || opts.method === 'DELETE' ? opts.method : null;
  const payload = hidden ? { ...(opts.body as object | undefined), _method: hidden } : opts.body;
  let body: string | undefined;
  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(payload);
  }
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(url, { method: hidden ? 'POST' : (opts.method ?? (body ? 'POST' : 'GET')), headers, body, signal: controller.signal });
  } catch (e) {
    const reason = controller.signal.aborted ? 'timeout' : e instanceof Error ? e.message : String(e);
    // fetch only says "Network request failed"; ask the phone's network layer for the real cause
    const detail = controller.signal.aborted ? '' : await nativeReason(url);
    throw new ApiError(detail ? `${reason}: ${detail}` : reason, 0, { url });
  } finally {
    clearTimeout(timer);
  }

  let data: Record<string, unknown> = {};
  const type = res.headers.get('content-type') ?? '';
  if (type.includes('json')) {
    data = ((await res.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  } else {
    await res.text().catch(() => '');
  }
  if (!res.ok || data.ok === false) {
    const message = (typeof data.message === 'string' && data.message) || (typeof data.error === 'string' && data.error) || `HTTP ${res.status}`;
    throw new ApiError(message, res.status || 500, data);
  }
  if (!type.includes('json')) throw new ApiError(`Not JSON (${type || 'no type'})`, 502, { url });
  return data as T;
}

/**
 * Sends a form, with files, through XMLHttpRequest. Expo's fetch cannot send a file picked on the
 * phone ({ uri, name, type }); React Native's XMLHttpRequest streams it straight from storage.
 */
function upload<T>(url: string, body: FormData, opts: Options): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(opts.method ?? 'POST', url);
    xhr.timeout = opts.timeoutMs ?? 60000;
    xhr.setRequestHeader('Accept', 'application/json');
    if (opts.token) xhr.setRequestHeader('Authorization', `Bearer ${opts.token}`);
    xhr.ontimeout = () => reject(new ApiError('timeout', 0, { url }));
    xhr.onerror = () => {
      const raw = (xhr as unknown as { _response?: unknown })._response;
      reject(new ApiError(typeof raw === 'string' && raw ? raw.slice(0, 300) : 'Network request failed', 0, { url }));
    };
    xhr.onload = () => {
      let data: Record<string, unknown> | null = null;
      try {
        data = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        // an HTML page from a firewall, or an upload larger than the server accepts
      }
      if (xhr.status >= 200 && xhr.status < 300 && data && data.ok !== false) {
        resolve(data as T);
        return;
      }
      const message = (typeof data?.message === 'string' && data.message) || (typeof data?.error === 'string' && data.error) || `HTTP ${xhr.status}`;
      reject(new ApiError(message, xhr.status || 500, data ?? {}));
    };
    xhr.send(body);
  });
}

/**
 * Repeats a simple GET with XMLHttpRequest, whose native error text (for example
 * "Trust anchor for certification path not found" or "Unable to resolve host") React Native
 * keeps on the request object, so the screen can show why the connection failed.
 */
function nativeReason(url: string): Promise<string> {
  return new Promise((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      const timer = setTimeout(() => {
        xhr.abort();
        resolve('no answer within 15 s');
      }, 15000);
      xhr.onload = () => {
        clearTimeout(timer);
        resolve(`a plain GET reached the server (HTTP ${xhr.status})`);
      };
      xhr.onerror = () => {
        clearTimeout(timer);
        const raw = (xhr as unknown as { _response?: unknown })._response;
        resolve(typeof raw === 'string' && raw ? raw.slice(0, 300) : '');
      };
      xhr.open('GET', url);
      xhr.send();
    } catch {
      resolve('');
    }
  });
}

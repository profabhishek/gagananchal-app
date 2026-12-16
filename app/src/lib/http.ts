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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20000);
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Encoding': 'identity' };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body; // fetch adds the multipart boundary itself
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(url, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, signal: controller.signal });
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

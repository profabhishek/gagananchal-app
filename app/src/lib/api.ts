import AsyncStorage from '@react-native-async-storage/async-storage';

import { API_URL } from './config';

export type SmritiKey = 'videshi_kalam' | 'videshi_nanhi_kalam' | 'pravasi_kalam' | 'atal_kavita';

export type Issue = {
  id: number;
  section?: SmritiKey | null;
  author?: string | null;
  /** Smriti entries: the author in Hindi, the country, and the special issue they were printed in */
  author_hi?: string | null;
  country?: string | null;
  country_hi?: string | null;
  source_title?: string | null;
  title: string;
  title_hi: string | null;
  volume: number | null;
  issue_no: string | null;
  period: string | null;
  year: number | null;
  is_special: boolean;
  released_on: string | null;
  page_count: number;
  cover: string | null;
  pdf_url: string | null;
  share_url?: string;
  likes?: number;
  comments?: number;
  updated_at: string | null;
};

export type Page = { n: number; image: string; thumb: string; w: number; h: number };
export type IssueDetail = Issue & { pages: Page[] };

const LIST_KEY = 'cache:issues:v1';
const detailKey = (id: number) => `cache:issue:${id}:v1`;

async function getJson<T>(path: string): Promise<T> {
  const url = `${API_URL}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    let res: Response;
    try {
      res = await fetch(url, {
        // Plain (uncompressed) responses: the list is small, and it avoids proxies or load balancers
        // that mishandle gzip for Android's HTTP client. Browsers ignore this header.
        headers: { Accept: 'application/json', 'Accept-Encoding': 'identity' },
        signal: controller.signal,
      });
    } catch (e) {
      // No connection, DNS/SSL failure or timeout: the request never got an answer.
      const reason = controller.signal.aborted ? 'timeout after 20 s' : e instanceof Error ? e.message : String(e);
      throw new Error(`${reason} — ${url}`);
    }
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok) throw new Error(`HTTP ${res.status} (${type || 'no type'}) — ${url}`);
    if (!type.includes('json')) {
      // Usually a firewall or Drupal page instead of the API.
      const text = (await res.text()).replace(/\s+/g, ' ').slice(0, 120);
      throw new Error(`Not JSON (${type || 'no type'}): ${text} — ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Result plus whether it came from the phone's saved copy (no internet). */
export type Loaded<T> = { data: T; fromCache: boolean };

/** All published issues, newest first. Saved on the phone so the shelf works offline. */
export async function fetchIssues(): Promise<Loaded<Issue[]>> {
  try {
    const all: Issue[] = [];
    let page = 1;
    let last = 1;
    do {
      const res = await getJson<{ data: Issue[]; meta: { last_page: number } }>(`/issues?per_page=100&page=${page}`);
      all.push(...res.data);
      last = res.meta.last_page;
      page++;
    } while (page <= last && page <= 20);
    AsyncStorage.setItem(LIST_KEY, JSON.stringify(all)).catch(() => {});
    return { data: all, fromCache: false };
  } catch (e) {
    const cached = await readCachedIssues();
    if (cached) return { data: cached, fromCache: true };
    throw e;
  }
}

export async function readCachedIssues(): Promise<Issue[] | null> {
  const raw = await AsyncStorage.getItem(LIST_KEY).catch(() => null);
  return raw ? (JSON.parse(raw) as Issue[]) : null;
}

/** One issue with its pages. Saved on the phone after the first open. */
export async function fetchIssue(id: number): Promise<Loaded<IssueDetail>> {
  try {
    const res = await getJson<{ data: IssueDetail }>(`/issues/${id}`);
    AsyncStorage.setItem(detailKey(id), JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, fromCache: false };
  } catch (e) {
    const raw = await AsyncStorage.getItem(detailKey(id)).catch(() => null);
    if (raw) return { data: JSON.parse(raw) as IssueDetail, fromCache: true };
    throw e;
  }
}

export type Institution = {
  id: number;
  name: string;
  name_hi: string | null;
  category: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  address: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  description: string | null;
};

const INSTITUTIONS_KEY = 'cache:institutions:v1';

/** Hindi institutions for the Institutions tab. Saved on the phone so the list works offline. */
export async function fetchInstitutions(): Promise<Loaded<Institution[]>> {
  try {
    const res = await getJson<{ data: Institution[] }>('/institutions');
    AsyncStorage.setItem(INSTITUTIONS_KEY, JSON.stringify(res.data)).catch(() => {});
    return { data: res.data, fromCache: false };
  } catch (e) {
    const raw = await AsyncStorage.getItem(INSTITUTIONS_KEY).catch(() => null);
    if (raw) return { data: JSON.parse(raw) as Institution[], fromCache: true };
    throw e;
  }
}

const SMRITI_KEY = 'cache:smriti:v1';

/** Published "Smriti Ke Sandarbh Se" entries of all four categories. Saved on the phone. */
export async function fetchSmriti(): Promise<Loaded<Issue[]>> {
  try {
    const all: Issue[] = [];
    let page = 1;
    let last = 1;
    do {
      const res = await getJson<{ data: Issue[]; meta: { last_page: number } }>(`/issues?section=smriti&per_page=100&page=${page}`);
      all.push(...res.data);
      last = res.meta.last_page;
      page++;
    } while (page <= last && page <= 20);
    AsyncStorage.setItem(SMRITI_KEY, JSON.stringify(all)).catch(() => {});
    return { data: all, fromCache: false };
  } catch (e) {
    const raw = await AsyncStorage.getItem(SMRITI_KEY).catch(() => null);
    if (raw) return { data: JSON.parse(raw) as Issue[], fromCache: true };
    throw e;
  }
}

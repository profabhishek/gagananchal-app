import AsyncStorage from '@react-native-async-storage/async-storage';

/** Where the reader stopped in each issue. */
export type Progress = { issueId: number; page: number; total: number; updatedAt: number };
export type Bookmark = { issueId: number; page: number; issueTitle: string; thumb: string | null; createdAt: number };

const PROGRESS_KEY = 'progress:v1';
const BOOKMARKS_KEY = 'bookmarks:v1';

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function write(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: reading still works, progress just isn't kept.
  }
}

export async function getAllProgress(): Promise<Record<string, Progress>> {
  return read<Record<string, Progress>>(PROGRESS_KEY, {});
}

export async function getProgress(issueId: number): Promise<Progress | null> {
  return (await getAllProgress())[String(issueId)] ?? null;
}

export async function saveProgress(p: Progress): Promise<void> {
  const all = await getAllProgress();
  all[String(p.issueId)] = p;
  await write(PROGRESS_KEY, all);
}

/** The issue read most recently, for the "continue reading" card. */
export async function getLastRead(): Promise<Progress | null> {
  const all = Object.values(await getAllProgress());
  if (!all.length) return null;
  return all.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export async function getBookmarks(): Promise<Bookmark[]> {
  const list = await read<Bookmark[]>(BOOKMARKS_KEY, []);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function isBookmarked(issueId: number, page: number): Promise<boolean> {
  return (await getBookmarks()).some((b) => b.issueId === issueId && b.page === page);
}

/** Adds the bookmark, or removes it if it exists. Returns the new state. */
export async function toggleBookmark(b: Omit<Bookmark, 'createdAt'>): Promise<boolean> {
  const list = await getBookmarks();
  const i = list.findIndex((x) => x.issueId === b.issueId && x.page === b.page);
  if (i >= 0) {
    list.splice(i, 1);
    await write(BOOKMARKS_KEY, list);
    return false;
  }
  list.push({ ...b, createdAt: Date.now() });
  await write(BOOKMARKS_KEY, list);
  return true;
}

export async function removeBookmark(issueId: number, page: number): Promise<void> {
  const list = (await getBookmarks()).filter((x) => !(x.issueId === issueId && x.page === page));
  await write(BOOKMARKS_KEY, list);
}

export { read as readJson, write as writeJson };

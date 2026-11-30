import type { Issue } from './api';

export type Lang = 'hi' | 'en';

const strings = {
  appName: { hi: 'गगनांचल', en: 'Gagananchal' },
  tagline: { hi: 'साहित्य, कला एवं संस्कृति का संगम', en: 'Literature, art and culture' },
  publisher: { hi: 'भारतीय सांस्कृतिक संबंध परिषद', en: 'Indian Council for Cultural Relations' },
  latest: { hi: 'नवीनतम अंक', en: 'Latest issue' },
  readNow: { hi: 'पढ़ें', en: 'Read now' },
  continueReading: { hi: 'पढ़ना जारी रखें', en: 'Continue reading' },
  allIssues: { hi: 'सभी अंक', en: 'All issues' },
  search: { hi: 'अंक खोजें', en: 'Search issues' },
  allYears: { hi: 'सभी वर्ष', en: 'All years' },
  allVolumes: { hi: 'सभी खंड', en: 'All volumes' },
  year: { hi: 'वर्ष', en: 'Year' },
  volume: { hi: 'खंड', en: 'Vol.' },
  issue: { hi: 'अंक', en: 'Issue' },
  special: { hi: 'विशेषांक', en: 'Special issue' },
  clear: { hi: 'हटाएँ', en: 'Clear' },
  noResults: { hi: 'इन फ़िल्टर से कोई अंक नहीं मिला', en: 'No issues match these filters' },
  offline: { hi: 'इंटरनेट नहीं है — सहेजे गए अंक दिख रहे हैं', en: 'Offline — showing saved issues' },
  loadError: { hi: 'अंक लोड नहीं हो सके', en: 'Could not load issues' },
  retry: { hi: 'फिर कोशिश करें', en: 'Try again' },
  page: { hi: 'पृष्ठ', en: 'Page' },
  pages: { hi: 'पृष्ठ', en: 'pages' },
  of: { hi: '/', en: 'of' },
  allPages: { hi: 'सभी पृष्ठ', en: 'All pages' },
  bookmarks: { hi: 'बुकमार्क', en: 'Bookmarks' },
  noBookmarks: { hi: 'अभी कोई बुकमार्क नहीं। पढ़ते समय 🔖 दबाएँ।', en: 'No bookmarks yet. Tap 🔖 while reading.' },
  bookmarkAdded: { hi: 'बुकमार्क जोड़ा गया', en: 'Bookmark added' },
  bookmarkRemoved: { hi: 'बुकमार्क हटाया गया', en: 'Bookmark removed' },
  remove: { hi: 'हटाएँ', en: 'Remove' },
  settings: { hi: 'सेटिंग्स', en: 'Settings' },
  theme: { hi: 'रूप-रंग', en: 'Look' },
  language: { hi: 'भाषा', en: 'Language' },
  notifications: { hi: 'नए अंक की सूचना', en: 'New issue alerts' },
  notificationsHint: { hi: 'नया अंक आने पर सूचना पाएँ', en: 'Get notified when a new issue is out' },
  notificationsDenied: { hi: 'फ़ोन की सेटिंग्स में सूचनाएँ चालू करें', en: 'Turn on notifications in your phone settings' },
  about: { hi: 'जानकारी', en: 'About' },
  website: { hi: 'ICCR वेबसाइट पर गगनांचल', en: 'Gagananchal on the ICCR website' },
  privacy: { hi: 'गोपनीयता नीति', en: 'Privacy policy' },
  version: { hi: 'संस्करण', en: 'Version' },
  back: { hi: 'वापस', en: 'Back' },
  close: { hi: 'बंद करें', en: 'Close' },
  zoomHint: { hi: 'ज़ूम के लिए दो बार टैप करें', en: 'Double-tap to zoom' },
  openError: { hi: 'यह अंक नहीं खुल सका', en: 'Could not open this issue' },
  newBadge: { hi: 'नया', en: 'New' },
} as const;

export type StringKey = keyof typeof strings;

export function t(lang: Lang, key: StringKey): string {
  return strings[key][lang];
}

const MONTHS_HI: Record<string, string> = {
  january: 'जनवरी', february: 'फ़रवरी', march: 'मार्च', april: 'अप्रैल', may: 'मई', june: 'जून',
  july: 'जुलाई', august: 'अगस्त', september: 'सितंबर', october: 'अक्टूबर', november: 'नवंबर', december: 'दिसंबर',
};

/** "March-June" → "मार्च–जून" (Hindi) or "March–June" (English). */
export function formatPeriod(period: string | null, lang: Lang): string {
  if (!period) return '';
  return period
    .split(/\s*[-–]\s*/)
    .map((m) => (lang === 'hi' ? MONTHS_HI[m.toLowerCase()] ?? m : m))
    .join('–');
}

/** Main line shown under a cover, e.g. "मार्च–जून 2026". */
export function issueHeading(issue: Issue, lang: Lang): string {
  if (lang === 'hi' && issue.title_hi) return issue.title_hi;
  const period = formatPeriod(issue.period, lang);
  if (period) return `${period} ${issue.year ?? ''}`.trim();
  if (issue.is_special) return `${t(lang, 'special')}${issue.year ? ' ' + issue.year : ''}`;
  return issue.title.replace(/^ICCR issues\s*/i, '').replace(/\s*Gagananchal\s*/i, ' ').trim() || issue.title;
}

/** Second line, e.g. "खंड 49 · अंक 2-3". */
export function issueSubheading(issue: Issue, lang: Lang): string {
  const parts: string[] = [];
  if (issue.volume) parts.push(`${t(lang, 'volume')} ${issue.volume}`);
  if (issue.issue_no) parts.push(`${t(lang, 'issue')} ${issue.issue_no}`);
  if (issue.is_special && (issue.period || parts.length)) parts.push(t(lang, 'special'));
  return parts.join(' · ');
}

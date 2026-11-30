export type ThemeId = 'heritage' | 'minimal' | 'festive' | 'iccr';

export type Theme = {
  id: ThemeId;
  name: { hi: string; en: string };
  dark: boolean;
  bg: string;          // screen background
  surface: string;     // cards
  ink: string;         // main text
  muted: string;       // secondary text
  line: string;        // borders
  primary: string;     // titles, buttons
  onPrimary: string;   // text on primary
  accent: string;      // ornaments, highlights
  accent2: string;     // second ornament colour
  readerBg: string;    // behind the open magazine
  readerBar: string;   // reader top/bottom bars
  readerInk: string;   // text on reader bars
  ornament: 'heritage' | 'minimal' | 'festive' | 'iccr';
  titleFont: string;   // big Devanagari titles
  radius: number;
};

export const FONTS = {
  title: 'TiroDevanagariHindi_400Regular',
  body: 'Mukta_400Regular',
  bodyMedium: 'Mukta_500Medium',
  bodyBold: 'Mukta_700Bold',
};

export const THEMES: Record<ThemeId, Theme> = {
  heritage: {
    id: 'heritage',
    name: { hi: 'विरासत', en: 'Heritage' },
    dark: false,
    bg: '#F3E8D3',
    surface: '#FBF4E6',
    ink: '#2B1D14',
    muted: '#7A6553',
    line: '#E0CFAF',
    primary: '#7A1F2B',
    onPrimary: '#FFF8EC',
    accent: '#B8862F',
    accent2: '#7A1F2B',
    readerBg: '#2A1D15',
    readerBar: 'rgba(30,20,14,0.92)',
    readerInk: '#F3E8D3',
    ornament: 'heritage',
    titleFont: FONTS.title,
    radius: 6,
  },
  minimal: {
    id: 'minimal',
    name: { hi: 'सादा', en: 'Minimal' },
    dark: false,
    bg: '#FAFAF7',
    surface: '#FFFFFF',
    ink: '#18181B',
    muted: '#71717A',
    line: '#E7E5E0',
    primary: '#18181B',
    onPrimary: '#FFFFFF',
    accent: '#C2410C',
    accent2: '#18181B',
    readerBg: '#EDEBE6',
    readerBar: 'rgba(250,250,247,0.95)',
    readerInk: '#18181B',
    ornament: 'minimal',
    titleFont: FONTS.title,
    radius: 14,
  },
  festive: {
    id: 'festive',
    name: { hi: 'उत्सव', en: 'Festive' },
    dark: false,
    bg: '#FFF1E0',
    surface: '#FFFFFF',
    ink: '#3A0B2C',
    muted: '#86506F',
    line: '#F6D3B0',
    primary: '#A8124F',
    onPrimary: '#FFF6EA',
    accent: '#F29D12',
    accent2: '#0E7C6B',
    readerBg: '#3A0B2C',
    readerBar: 'rgba(58,11,44,0.93)',
    readerInk: '#FFE7C6',
    ornament: 'festive',
    titleFont: FONTS.title,
    radius: 12,
  },
  iccr: {
    id: 'iccr',
    name: { hi: 'ICCR', en: 'ICCR' },
    dark: false,
    bg: '#EEF1F7',
    surface: '#FFFFFF',
    ink: '#0F1B3D',
    muted: '#56607A',
    line: '#D9DEEA',
    primary: '#14234B',
    onPrimary: '#FFFFFF',
    accent: '#C8962E',
    accent2: '#14234B',
    readerBg: '#0D1733',
    readerBar: 'rgba(13,23,51,0.93)',
    readerInk: '#EEF1F7',
    ornament: 'iccr',
    titleFont: FONTS.title,
    radius: 10,
  },
};

export const THEME_ORDER: ThemeId[] = ['heritage', 'minimal', 'festive', 'iccr'];

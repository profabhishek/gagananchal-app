import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color: string; filled?: boolean };

export const BackIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M15 5l-7 7 7 7" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const BookmarkIcon = ({ size = 24, color, filled }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2-6.5 4.2v-16a1 1 0 0 1 1-1z" stroke={color} strokeWidth={2} strokeLinejoin="round" fill={filled ? color : 'none'} />
  </Svg>
);

export const SettingsIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Circle cx={16} cy={7} r={2.4} stroke={color} strokeWidth={2} />
    <Circle cx={10} cy={17} r={2.4} stroke={color} strokeWidth={2} />
  </Svg>
);

export const GridIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={4} y={4} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={2} />
    <Rect x={13.5} y={4} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={2} />
    <Rect x={4} y={13.5} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={2} />
    <Rect x={13.5} y={13.5} width={6.5} height={6.5} rx={1.2} stroke={color} strokeWidth={2} />
  </Svg>
);

export const SearchIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={6.5} stroke={color} strokeWidth={2} />
    <Path d="M16 16l4 4" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const CloseIcon = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

export const ChevronDown = ({ size = 16, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 9l6 6 6-6" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const CheckIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

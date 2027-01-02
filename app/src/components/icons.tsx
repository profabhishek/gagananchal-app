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

export const ZoomInIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={10.5} cy={10.5} r={6.8} stroke={color} strokeWidth={2} />
    <Path d="M15.6 15.6L20.5 20.5M10.5 7.6v5.8M7.6 10.5h5.8" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const ZoomOutIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={10.5} cy={10.5} r={6.8} stroke={color} strokeWidth={2} />
    <Path d="M15.6 15.6L20.5 20.5M7.6 10.5h5.8" stroke={color} strokeWidth={2} strokeLinecap="round" />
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

export const HomeIcon = ({ size = 24, color, filled }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3.5 10.5L12 3.8l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-6h-5.6v6H5A1.5 1.5 0 0 1 3.5 19v-8.5z" stroke={color} strokeWidth={2} strokeLinejoin="round" fill={filled ? color : 'none'} />
  </Svg>
);

export const FormIcon = ({ size = 24, color, filled }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 3.5h8.5L19 8v12a.5.5 0 0 1-.5.5h-12A1.5 1.5 0 0 1 5 19V4.5a1 1 0 0 1 1-1z" stroke={color} strokeWidth={2} strokeLinejoin="round" fill={filled ? color : 'none'} />
    <Path d="M14.5 3.5V8H19" stroke={filled ? '#fff' : color} strokeWidth={2} strokeLinejoin="round" />
    <Path d="M8.5 12.5h7M8.5 16h5" stroke={filled ? '#fff' : color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const InstitutionIcon = ({ size = 24, color, filled }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 9.2L12 4l9 5.2H3z" stroke={color} strokeWidth={2} strokeLinejoin="round" fill={filled ? color : 'none'} />
    <Path d="M5.5 10v7.5M10 10v7.5M14 10v7.5M18.5 10v7.5M3.5 20.5h17" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const ProfileIcon = ({ size = 24, color, filled }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={8.2} r={4} stroke={color} strokeWidth={2} fill={filled ? color : 'none'} />
    <Path d="M4.5 20.5c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2" stroke={color} strokeWidth={2} strokeLinecap="round" fill={filled ? color : 'none'} />
  </Svg>
);

export const AttachIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.4 3.4 0 0 1 4.8 4.8l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const RefreshIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const GlobeIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={2} />
    <Path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5s1.1-6.1 3.4-8.5z" stroke={color} strokeWidth={2} />
  </Svg>
);

export const MailIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3.5} y={5.5} width={17} height={13} rx={1.8} stroke={color} strokeWidth={2} />
    <Path d="M4 7l8 6 8-6" stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);

export const PhoneIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6.6 3.8l2.5-.3 1.7 4.2-2 1.4a11 11 0 0 0 6.1 6.1l1.4-2 4.2 1.7-.3 2.5a2 2 0 0 1-2.1 1.7C10.9 18.6 5.4 13.1 4.9 5.9a2 2 0 0 1 1.7-2.1z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);

export const PinIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    <Circle cx={12} cy={10} r={2.3} stroke={color} strokeWidth={2} />
  </Svg>
);

export const ChevronRight = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M9 5l7 7-7 7" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const LocationIcon = ({ size = 64, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 21.5s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    <Circle cx={12} cy={9.5} r={2.6} stroke={color} strokeWidth={1.6} />
  </Svg>
);

export const HeartIcon = ({ size = 24, color, filled }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 20.2S3.8 15.3 3.8 9.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.2 2.8c0 5.9-8.2 10.8-8.2 10.8z" stroke={color} strokeWidth={2} strokeLinejoin="round" fill={filled ? color : 'none'} />
  </Svg>
);

export const CommentIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.7V17H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);

export const ShareIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={17.5} cy={5.5} r={2.6} stroke={color} strokeWidth={2} />
    <Circle cx={6} cy={12} r={2.6} stroke={color} strokeWidth={2} />
    <Circle cx={17.5} cy={18.5} r={2.6} stroke={color} strokeWidth={2} />
    <Path d="M8.4 10.7l6.7-3.8M8.4 13.3l6.7 3.8" stroke={color} strokeWidth={2} />
  </Svg>
);

export const MoreIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={5.5} r={1.8} fill={color} />
    <Circle cx={12} cy={12} r={1.8} fill={color} />
    <Circle cx={12} cy={18.5} r={1.8} fill={color} />
  </Svg>
);

export const PenIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4 20l1.2-4.6L16.4 4.2a1.6 1.6 0 0 1 2.3 0l1.1 1.1a1.6 1.6 0 0 1 0 2.3L8.6 18.8 4 20zM14.2 6.4l3.4 3.4" stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);

export const CalendarIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3.8} y={5.5} width={16.4} height={14.7} rx={2} stroke={color} strokeWidth={2} />
    <Path d="M4 10h16M8.2 3.5v4M15.8 3.5v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const TopicIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.7 10.7c.8.7 1.2 1.3 1.2 2.3h5c0-1 .4-1.6 1.2-2.3A6 6 0 0 0 12 3z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const BookIcon = ({ size = 24, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 6.5C10 5 7 4.5 3.5 4.7v13.5c3.5-.2 6.5.3 8.5 1.8 2-1.5 5-2 8.5-1.8V4.7C17 4.5 14 5 12 6.5zM12 6.5V20" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import type { Theme } from '@/lib/themes';

/**
 * A thin decorative band that gives each theme its character.
 * All motifs are simple original geometric patterns drawn in SVG.
 */
export function OrnamentBand({ theme, height = 18 }: { theme: Theme; height?: number }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const h = height;
  const mid = h / 2;

  let content: React.ReactNode = null;
  if (width > 0) {
    if (theme.ornament === 'heritage') {
      // Scalloped arches with dots, between two gold rules.
      const step = 18;
      const n = Math.ceil(width / step) + 1;
      content = (
        <G>
          <Line x1={0} y1={1} x2={width} y2={1} stroke={theme.accent} strokeWidth={1.2} />
          <Line x1={0} y1={h - 1} x2={width} y2={h - 1} stroke={theme.accent} strokeWidth={1.2} />
          {Array.from({ length: n }, (_, i) => (
            <G key={i}>
              <Path d={`M${i * step} ${h - 3} q ${step / 2} ${-(h - 7)} ${step} 0`} stroke={theme.accent2} strokeWidth={1.2} fill="none" />
              <Circle cx={i * step + step / 2} cy={h - 4.5} r={1.4} fill={theme.accent} />
            </G>
          ))}
        </G>
      );
    } else if (theme.ornament === 'festive') {
      // Rangoli dots: alternating diamonds and dots in marigold, rani pink and green.
      const step = 16;
      const n = Math.ceil(width / step) + 1;
      const colors = [theme.accent, theme.primary, theme.accent2];
      content = (
        <G>
          {Array.from({ length: n }, (_, i) => {
            const x = i * step + step / 2;
            const c = colors[i % 3];
            return i % 2 === 0 ? (
              <Path key={i} d={`M${x} ${mid - 5} L${x + 5} ${mid} L${x} ${mid + 5} L${x - 5} ${mid} Z`} fill={c} />
            ) : (
              <G key={i}>
                <Circle cx={x} cy={mid - 4} r={1.6} fill={c} />
                <Circle cx={x} cy={mid + 4} r={1.6} fill={c} />
                <Circle cx={x} cy={mid} r={2.2} fill={c} />
              </G>
            );
          })}
        </G>
      );
    } else if (theme.ornament === 'iccr') {
      // Double gold rule with a central diamond.
      const c = width / 2;
      content = (
        <G>
          <Line x1={0} y1={mid - 2} x2={c - 12} y2={mid - 2} stroke={theme.accent} strokeWidth={1.4} />
          <Line x1={0} y1={mid + 2} x2={c - 12} y2={mid + 2} stroke={theme.accent} strokeWidth={0.8} />
          <Line x1={c + 12} y1={mid - 2} x2={width} y2={mid - 2} stroke={theme.accent} strokeWidth={1.4} />
          <Line x1={c + 12} y1={mid + 2} x2={width} y2={mid + 2} stroke={theme.accent} strokeWidth={0.8} />
          <Rect x={c - 5} y={mid - 5} width={10} height={10} transform={`rotate(45 ${c} ${mid})`} fill={theme.accent} />
        </G>
      );
    } else {
      content = <Line x1={0} y1={mid} x2={width} y2={mid} stroke={theme.line} strokeWidth={1} />;
    }
  }

  return (
    <View onLayout={onLayout} style={{ height: h, width: '100%' }}>
      {width > 0 && (
        <Svg width={width} height={h}>
          {content}
        </Svg>
      )}
    </View>
  );
}

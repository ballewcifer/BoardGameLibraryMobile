/**
 * RibbonBadge — a gold / silver / bronze medal hanging from a blue ribbon,
 * with the place number on the face. Rank colours read at a glance, and the
 * numeral stays legible at the small size used on the Dashboard.
 *
 * rank: 1 | 2 | 3
 */
import React from 'react';
import Svg, { Defs, LinearGradient, Stop, Circle, Path, Text as SvgText } from 'react-native-svg';

const CONFIGS = {
  1: { top: '#FFE9A3', bottom: '#E3A700', rim: '#835D00', ink: '#5C3D00', a11y: 'First place' },
  2: { top: '#F7F9FB', bottom: '#AAB5C0', rim: '#5A6674', ink: '#2F3A46', a11y: 'Second place' },
  3: { top: '#F3B98A', bottom: '#B8692B', rim: '#7A4519', ink: '#4A2808', a11y: 'Third place' },
} as const;

const RIBBON_L = '#1366C9';
const RIBBON_R = '#0B3F80';

const W = 54;
const H = 82;
const CX = W / 2;
const CY = 54;
const R_OUT = 22;
const R_FACE = 18;

interface Props { rank: 1 | 2 | 3; size?: number; }

export default function RibbonBadge({ rank, size = 1 }: Props) {
  const c = CONFIGS[rank];
  const id = `medal${rank}`;

  return (
    <Svg
      width={W * size}
      height={H * size}
      viewBox={`0 0 ${W} ${H}`}
      accessibilityLabel={c.a11y}
      accessibilityRole="image"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.top} />
          <Stop offset="1" stopColor={c.bottom} />
        </LinearGradient>
      </Defs>

      {/* Ribbon: two bands crossing into a V above the medal */}
      <Path d="M 8 0 L 22 0 L 33 40 L 19 40 Z" fill={RIBBON_L} />
      <Path d="M 32 0 L 46 0 L 35 40 L 21 40 Z" fill={RIBBON_R} />

      {/* Medal: rim, face, inner ring */}
      <Circle cx={CX} cy={CY} r={R_OUT} fill={c.rim} />
      <Circle cx={CX} cy={CY} r={R_OUT - 2} fill={`url(#${id})`} />
      <Circle cx={CX} cy={CY} r={R_FACE} fill="none" stroke={c.rim} strokeWidth={1} opacity={0.55} />

      <SvgText
        x={CX} y={CY + 8.5}
        textAnchor="middle"
        fill={c.ink}
        fontSize={25}
        fontWeight="bold"
      >
        {rank}
      </SvgText>
    </Svg>
  );
}

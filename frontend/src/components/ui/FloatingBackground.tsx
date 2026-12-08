'use client';

import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Icon } from './Icons';
import { IllustrationPlant } from './Illustrations';

export type FloatingDensity = 'minimal' | 'medium' | 'lots';

type FloatingKind = 'leaf' | 'plant' | 'dots' | 'star' | 'cloud' | 'circle' | 'sparkle';

interface FloatingItem {
  kind:   FloatingKind;
  top:    string;
  left:   string;
  size:   number;
  dur:    number;
  delay:  number;
  rot:    number;
  dx:     number;  // horizontal drift in px
  dy:     number;  // vertical drift in px
  /** Gutter variant only: hidden under 720px, where the card fills the screen. */
  hideSm?: boolean;
}

const ALL_ITEMS: FloatingItem[] = [
  // corners — leaves and plants anchor the edges
  { kind: 'leaf',    top: '8%',  left: '4%',  size: 60,  dur: 22, delay: 0,   rot: -12, dx:  6,  dy: -14 },
  { kind: 'leaf',    top: '70%', left: '88%', size: 80,  dur: 28, delay: 2,   rot:  20, dx: -8,  dy: -10 },
  { kind: 'plant',   top: '22%', left: '92%', size: 64,  dur: 26, delay: 1,   rot:   8, dx: -6,  dy:  12 },
  { kind: 'plant',   top: '78%', left: '3%',  size: 70,  dur: 24, delay: 3,   rot:  -6, dx:  8,  dy:  -8 },
  // mid — stars and sparkles, tiny
  { kind: 'star',    top: '12%', left: '60%', size: 28,  dur: 18, delay: 0.5, rot:   0, dx:  4,  dy:  -8 },
  { kind: 'star',    top: '55%', left: '12%', size: 22,  dur: 20, delay: 4,   rot:   0, dx: -4,  dy:   6 },
  { kind: 'sparkle', top: '50%', left: '70%', size: 18,  dur: 12, delay: 3,   rot:   0, dx:  3,  dy:  -6 },
  { kind: 'sparkle', top: '20%', left: '20%', size: 14,  dur: 14, delay: 0.8, rot:   0, dx: -3,  dy:   5 },
  // cloud and circle for texture
  { kind: 'cloud',   top: '35%', left: '78%', size: 70,  dur: 32, delay: 1.5, rot:   0, dx: -10, dy:  -6 },
  { kind: 'circle',  top: '88%', left: '45%', size: 16,  dur: 16, delay: 2.5, rot:   0, dx:  6,  dy: -10 },
  { kind: 'circle',  top: '5%',  left: '38%', size: 12,  dur: 14, delay: 1,   rot:   0, dx: -4,  dy:   8 },
  // dots grid — slow spin in center, very faint
  { kind: 'dots',    top: '45%', left: '50%', size: 200, dur: 60, delay: 0,   rot:   0, dx:   0, dy:   0 },
  // two extra items (added for slightly richer density)
  { kind: 'leaf',    top: '40%', left: '96%', size: 44,  dur: 30, delay: 5,   rot:  15, dx: -5,  dy: -10 },
  { kind: 'sparkle', top: '90%', left: '22%', size: 16,  dur: 16, delay: 2,   rot:   0, dx:  4,  dy:  -7 },
];

// Side-band layout (2026-12-08, onboarding): the scatter list above keeps everything at the
// screen's corners, which on a wide screen leaves the space beside a 640px card looking bare.
// These sit in the gutters instead, larger and a little stronger. The bottom-left gutter is
// left clear for OnboardingGarden at >=1100px. Positions are fixed numbers, so SSR-safe.
const GUTTER_ITEMS: FloatingItem[] = [
  // left gutter (top half only)
  { kind: 'leaf',    top: '7%',  left: '5%',  size: 74, dur: 24, delay: 0,   rot: -14, dx:  6, dy: -12, hideSm: true },
  { kind: 'sparkle', top: '24%', left: '13%', size: 22, dur: 13, delay: 1,   rot:   0, dx: -3, dy:   6, hideSm: true },
  { kind: 'star',    top: '36%', left: '4%',  size: 34, dur: 19, delay: 2.5, rot:   0, dx:  4, dy:  -8, hideSm: true },
  { kind: 'cloud',   top: '15%', left: '2%',  size: 84, dur: 34, delay: 1.5, rot:   0, dx: 10, dy:  -6, hideSm: true },
  // right gutter
  { kind: 'plant',   top: '9%',  left: '88%', size: 84, dur: 26, delay: 1,   rot:   8, dx: -6, dy:  12, hideSm: true },
  { kind: 'leaf',    top: '30%', left: '93%', size: 66, dur: 28, delay: 3,   rot:  18, dx: -7, dy: -10, hideSm: true },
  { kind: 'sparkle', top: '47%', left: '86%', size: 24, dur: 12, delay: 0.5, rot:   0, dx:  3, dy:  -6, hideSm: true },
  { kind: 'plant',   top: '66%', left: '90%', size: 76, dur: 24, delay: 2,   rot:  -6, dx:  8, dy:  -8, hideSm: true },
  { kind: 'star',    top: '84%', left: '84%', size: 30, dur: 18, delay: 4,   rot:   0, dx: -4, dy:   6, hideSm: true },
  { kind: 'circle',  top: '92%', left: '94%', size: 18, dur: 15, delay: 2.5, rot:   0, dx:  5, dy:  -9, hideSm: true },
  // bottom edge, clear of the garden
  { kind: 'leaf',    top: '88%', left: '60%', size: 54, dur: 30, delay: 5,   rot:  12, dx: -5, dy: -10 },
  { kind: 'sparkle', top: '93%', left: '20%', size: 20, dur: 14, delay: 1,   rot:   0, dx:  4, dy:  -6 },
];

// minimal: 6 items (was 4)
// medium:  10 items (was 8)
// lots:    all 14
const COUNTS: Record<FloatingDensity, number> = { minimal: 6, medium: 10, lots: 14 };

// ─── Individual element ───────────────────────────────────────────────────────

function FloatingThing({
  kind, top, left, size, dur, delay, rot, dx, dy, hideSm, reduce, strength,
}: FloatingItem & { reduce: boolean; strength: number }) {
  const base: CSSProperties = {
    position: 'absolute',
    top, left,
    width: size,
    height: size,
    color: 'var(--accent)',
    opacity: kind === 'dots' ? 0.07 : strength,
  };

  // dots spin continuously; everything else drifts back and forth
  const animateProps = reduce
    ? {}
    : kind === 'dots'
      ? { rotate: 360 }
      : { x: [0, dx, 0], y: [0, dy, 0], rotate: [rot, rot + 5, rot] };

  const transitionProps = reduce
    ? {}
    : kind === 'dots'
      ? { duration: dur, ease: 'linear' as const, repeat: Infinity }
      : { duration: dur, ease: 'easeInOut' as const, repeat: Infinity, delay, times: [0, 0.5, 1] };

  const content: Record<FloatingKind, React.ReactNode> = {
    leaf: <Icon.Leaf size={size} />,
    plant: <IllustrationPlant size={size} />,
    star: (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none"
        stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M12 3v18M3 12h18M5 5l14 14M19 5 5 19" />
      </svg>
    ),
    cloud: (
      <svg viewBox="0 0 64 40" width={size} height={size * 0.625} fill="none"
        stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 28c-5 0-9-3-9-8s4-8 9-8c1-5 6-9 12-9s11 4 12 9c5 0 9 3 9 8s-4 8-9 8H14Z"
          fill="var(--accent-wash)" />
      </svg>
    ),
    circle: (
      <svg viewBox="0 0 24 24" width={size} height={size}>
        <circle cx="12" cy="12" r="6" fill="currentColor" opacity="0.5" />
      </svg>
    ),
    sparkle: (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none"
        stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M12 3v6M12 15v6M3 12h6M15 12h6" />
      </svg>
    ),
    dots: (
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        {Array.from({ length: 9 }, (_, r) =>
          Array.from({ length: 9 }, (_, c) => (
            <circle key={`${r}-${c}`} cx={10 + c * 10} cy={10 + r * 10} r="1"
              fill="currentColor" opacity={(r + c) % 3 === 0 ? 0.7 : 0.35} />
          ))
        ).flat()}
      </svg>
    ),
  };

  return (
    <motion.div
      className={hideSm ? 'fb-hide-sm' : undefined}
      style={base}
      animate={animateProps}
      transition={transitionProps}
    >
      {content[kind]}
    </motion.div>
  );
}

// ─── Container ────────────────────────────────────────────────────────────────

// App shell (2026-12-09): both gutters, full height, nothing along the bottom edge (the content column
// owns it). Everything stays within ~13% of either side so it never touches a 900px column at >=1240px.
const SIDE_ITEMS: FloatingItem[] = [
  { kind: 'leaf',    top: '8%',  left: '4%',  size: 70, dur: 24, delay: 0,   rot: -14, dx:  6, dy: -12 },
  { kind: 'cloud',   top: '20%', left: '2%',  size: 80, dur: 34, delay: 1.5, rot:   0, dx: 10, dy:  -6 },
  { kind: 'star',    top: '36%', left: '8%',  size: 32, dur: 19, delay: 2.5, rot:   0, dx:  4, dy:  -8 },
  { kind: 'plant',   top: '52%', left: '3%',  size: 78, dur: 26, delay: 0.5, rot:  -6, dx:  6, dy: -10 },
  { kind: 'sparkle', top: '68%', left: '10%', size: 22, dur: 13, delay: 1,   rot:   0, dx: -3, dy:   6 },
  { kind: 'leaf',    top: '80%', left: '4%',  size: 60, dur: 28, delay: 3.5, rot:  20, dx:  5, dy: -9 },
  { kind: 'circle',  top: '93%', left: '9%',  size: 16, dur: 15, delay: 2,   rot:   0, dx:  4, dy: -8 },
  { kind: 'plant',   top: '9%',  left: '90%', size: 80, dur: 26, delay: 1,   rot:   8, dx: -6, dy:  12 },
  { kind: 'leaf',    top: '28%', left: '94%', size: 64, dur: 28, delay: 3,   rot:  18, dx: -7, dy: -10 },
  { kind: 'sparkle', top: '44%', left: '90%', size: 24, dur: 12, delay: 0.5, rot:   0, dx:  3, dy:  -6 },
  { kind: 'plant',   top: '62%', left: '92%', size: 74, dur: 24, delay: 2,   rot:  -6, dx:  8, dy:  -8 },
  { kind: 'star',    top: '82%', left: '89%', size: 30, dur: 18, delay: 4,   rot:   0, dx: -4, dy:   6 },
  { kind: 'cloud',   top: '90%', left: '94%', size: 70, dur: 32, delay: 5,   rot:   0, dx: -8, dy:  -5 },
];

export interface FloatingBackgroundProps {
  density?: FloatingDensity;
  /** 'gutters' fills the bands beside a centred column (onboarding); density is ignored. */
  variant?: 'scatter' | 'gutters' | 'sides';
}

export default function FloatingBackground({ density = 'medium', variant = 'scatter' }: FloatingBackgroundProps) {
  const reduce = useReducedMotion() ?? false;
  const isGutters = variant !== 'scatter';
  const items = variant === 'sides' ? SIDE_ITEMS : isGutters ? GUTTER_ITEMS : ALL_ITEMS.slice(0, COUNTS[density]);
  const strength = variant === 'sides' ? 0.28 : isGutters ? 0.32 : 0.2;

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}
    >
      {items.map((it, i) => (
        <FloatingThing key={i} {...it} reduce={reduce} strength={strength} />
      ))}
    </div>
  );
}

'use client'

// Deviation from screens-onboarding.jsx (2026-12-08, logged in MISSING_REFERENCES.md): the reference has
// no background art, but our flow asks ten questions and the space beside the card read as empty. This
// plant grows one leaf per answered step and blooms on the last page, so progress is something you can
// see, not just a line. Hardcoded paths + .toFixed only (no Math.sin/cos/random: SSR-safe geometry).
// Framer Motion owns it because it is component-state animation; the shell's MotionConfig
// reducedMotion="user" strips the transforms for people who ask for less movement.
import { motion } from 'framer-motion'

interface Props {
  /** 0 (welcome page) to 1 (the closing page). */
  progress: number
}

const LEAF = 'M0 0 C 14 -11 34 -11 46 -2 C 34 9 14 11 0 0 Z'
const LEAF_VEIN = 'M3 0 C 16 -1 28 -2 40 -2'

// Where each leaf sits on the stem, which side, and how it leans. Ordered bottom to top.
const LEAVES = [
  { x: 99,  y: 236, side:  1, tilt: -32, scale: 1.15 },
  { x: 100, y: 214, side: -1, tilt: -30, scale: 1.1 },
  { x: 102, y: 192, side:  1, tilt: -36, scale: 1.0 },
  { x: 102, y: 170, side: -1, tilt: -34, scale: 0.95 },
  { x: 101, y: 148, side:  1, tilt: -40, scale: 0.85 },
  { x: 100, y: 126, side: -1, tilt: -38, scale: 0.78 },
  { x: 99,  y: 104, side:  1, tilt: -44, scale: 0.7 },
  { x: 100, y: 84,  side: -1, tilt: -42, scale: 0.6 },
] as const

const PETAL_ANGLES = [0, 72, 144, 216, 288] as const
const SPRING = { type: 'spring', stiffness: 170, damping: 15 } as const

export default function OnboardingGarden({ progress }: Props) {
  const p = Math.max(0, Math.min(1, progress))
  const stem = 0.1 + 0.9 * Math.min(1, p / 0.9)
  const budShown = p >= 0.9 && p < 1
  const bloomShown = p >= 1

  return (
    <div className="onb-garden" aria-hidden="true">
      <svg viewBox="0 0 200 320" width="100%" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
        style={{ color: 'var(--accent)', display: 'block' }}>
        {/* ground line */}
        <path d="M24 316.000 Q 100 311.500 176 316.000" stroke="var(--ink-faint)" strokeWidth="1.4" strokeDasharray="3 6" />

        {/* pot */}
        <path d="M70 268.000 h60 l-6 40 c-.5 4 -3 6 -7 6 H83 c-4 0 -6.5 -2 -7 -6 Z"
          fill="var(--surface-2)" />
        <path d="M66 268.000 h68" strokeWidth="2.2" />

        {/* stem */}
        <motion.path
          d="M100 268.000 C 98 220 104 170 100 120 C 97 90 102 70 100 56"
          initial={false}
          animate={{ pathLength: stem }}
          transition={{ duration: 0.7, ease: [0.34, 1.4, 0.64, 1] }}
          strokeWidth="2.4"
        />

        {/* leaves: one per answered step */}
        {LEAVES.map((leaf, i) => {
          const shown = p >= (i + 1) * 0.1
          return (
            <g key={i} transform={`translate(${leaf.x} ${leaf.y}) scale(${leaf.side} 1) rotate(${leaf.tilt})`}>
              <motion.g
                style={{ originX: 0, originY: 0.5 }}
                initial={false}
                animate={{ scale: shown ? leaf.scale : 0, opacity: shown ? 1 : 0 }}
                transition={SPRING}
              >
                <path d={LEAF} fill="var(--accent-wash)" />
                <path d={LEAF_VEIN} strokeWidth="1.1" opacity="0.7" />
              </motion.g>
            </g>
          )
        })}

        {/* bud, then bloom */}
        <motion.g
          style={{ originX: 0.5, originY: 1 }}
          initial={false}
          animate={{ scale: budShown ? 1 : 0, opacity: budShown ? 1 : 0 }}
          transition={SPRING}
        >
          <ellipse cx="100" cy="46" rx="8" ry="12" fill="var(--accent-wash)" />
          <path d="M100 36 V56" strokeWidth="1.1" opacity="0.7" />
        </motion.g>

        <motion.g
          style={{ originX: 0.5, originY: 0.5 }}
          initial={false}
          animate={{ scale: bloomShown ? 1 : 0, opacity: bloomShown ? 1 : 0 }}
          transition={SPRING}
        >
          <g transform="translate(100 44)">
            {PETAL_ANGLES.map(a => (
              <ellipse key={a} cx="0" cy="-15" rx="7.5" ry="13" transform={`rotate(${a})`}
                fill="var(--accent-wash)" />
            ))}
            <circle cx="0" cy="0" r="5.5" fill="var(--accent)" stroke="none" opacity="0.85" />
          </g>
        </motion.g>
      </svg>
    </div>
  )
}

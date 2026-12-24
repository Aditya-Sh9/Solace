'use client'

import IllustratedSlider from '@/src/components/ui/IllustratedSlider'

interface EnergyRowProps {
  value:    number | null   // 1–6
  onClear:  () => void
  onChange: (v: number) => void
}

export default function EnergyRow({ value, onChange, onClear }: EnergyRowProps) {
  return (
    <IllustratedSlider
      label="Energy"
      value={value}
      onChange={onChange} onClear={onClear}
      min={1}
      max={6}
      icon={
        <svg width={18} height={18} viewBox="0 0 24 24"
          stroke="var(--ink-muted)" strokeWidth={1.6} strokeLinecap="round"
          strokeLinejoin="round" fill="none">
          <path d="M13.2 4.8 7 13.2h6l-2.2 6 7-9H12l1.2-5.4Z" />
        </svg>
      }
    />
  )
}

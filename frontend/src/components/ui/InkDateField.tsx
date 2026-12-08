'use client'

// Replaces the browser's native date input (generic blue/black system popup). No mock exists — see
// design-reference/MISSING_REFERENCES.md. The field looks like `.ink-input`; the popover is a paper note.

import { useEffect, useId, useRef, useState } from 'react'
import InkCard from './InkCard'
import InkCalendar from './InkCalendar'
import { Icon } from './Icons'
import { formatShort } from '@/src/lib/format/calendar-dates'

export interface InkDateFieldProps {
  value:    string
  onChange: (iso: string) => void
  min?:     string
  max?:     string
  today?:   string
  /** Id of the element that names this field (the eyebrow above it). */
  labelledBy?: string
  placeholder?: string
}

export default function InkDateField({ value, onChange, min, max, today, labelledBy, placeholder = 'pick a day' }: InkDateFieldProps) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popId = useId()

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isOpen])

  const close = () => {
    setIsOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div
      className="ink-datefield"
      ref={rootRef}
      onKeyDown={e => { if (e.key === 'Escape' && isOpen) { e.stopPropagation(); close() } }}
    >
      <button
        type="button"
        ref={buttonRef}
        className="ink-input ink-datefield-btn"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? popId : undefined}
        aria-labelledby={labelledBy}
        onClick={() => setIsOpen(o => !o)}
      >
        <span className={value ? undefined : 'hand ink-datefield-empty'}>{value ? formatShort(value) : placeholder}</span>
        <Icon.Calendar size={18} color="var(--ink-muted)" />
      </button>

      {isOpen && (
        // Positioning lives on this wrapper: InkCard's own root sets `position: relative` inline.
        <div className="ink-datefield-pop" id={popId} role="dialog" aria-label="Choose a day">
          <InkCard variant="note" style={{ padding: 16 }}>
            <InkCalendar
              value={value}
              min={min}
              max={max}
              today={today}
              autoFocus
              onChange={iso => { onChange(iso); close() }}
            />
          </InkCard>
        </div>
      )}
    </div>
  )
}

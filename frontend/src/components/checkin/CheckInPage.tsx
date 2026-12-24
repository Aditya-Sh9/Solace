'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/src/hooks/use-auth'
import { useInkEntrance } from '@/src/hooks/use-ink-entrance'
import InkCard from '@/src/components/ui/InkCard'
import InkButton from '@/src/components/ui/InkButton'
import { Icon } from '@/src/components/ui/Icons'
import FormError from '@/src/components/ui/FormError'
import MoodPickerRow  from './MoodPickerRow'
import EnergyRow      from './EnergyRow'
import SleepRow       from './SleepRow'
import WaterRow       from './WaterRow'
import SunlightRow    from './SunlightRow'
import StressRow      from './StressRow'
import ChipMultiSelect from './ChipMultiSelect'
import NotesField      from './NotesField'
import SaveSuccess     from './SaveSuccess'
import { SYMPTOM_OPTIONS, FOOD_GROUP_OPTIONS } from '@/src/constants/checkin'
import { saveCheckIn, getTodayCheckIn } from '@/src/lib/api/checkin'
import DashboardError from '@/src/components/dashboard/DashboardError'
import { localToday, parseIso, MONTHS_SHORT } from '@/src/lib/format/calendar-dates'
import type { CheckInFormData } from '@/src/types/checkin'

// Deviation from screens-checkin.jsx (2026-12-22): the sliders start empty instead of on a number.
// A pre-filled "7h, 4 glasses" was saved as a real answer by anyone who didn't touch it, and the
// insights then read a pattern into days nobody had described.
const EMPTY_FORM: CheckInFormData = {
  moodScore:       null,
  energyScore:     null,
  sleepHours:      null,
  waterGlasses:    null,
  sunlightMinutes: null,
  stressLevel:     null,
  symptoms:        [],
  foodGroups:      [],
  notes:           '',
}

export default function CheckInPage() {
  const router = useRouter()
  const { loading: authLoading } = useAuth()
  const hasFetched = useRef(false)
  const [form,    setForm]    = useState<CheckInFormData>(EMPTY_FORM)
  const [initialLoading, setInitialLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [isEdit,  setIsEdit]  = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [isTouched,  setIsTouched]  = useState(false)
  // Pinned when the entry loads: past midnight, this page is still about the day it was opened on.
  const [day, setDay] = useState('')

  const loadToday = useCallback(async () => {
    setInitialLoading(true)
    setLoadFailed(false)
    const { data, error: fetchError } = await getTodayCheckIn()
    setDay(localToday())
    setInitialLoading(false)
    // Never show an empty form here: today may already have an entry, and saving would replace it.
    if (fetchError) { setLoadFailed(true); return }
    if (!data) return
    setIsEdit(true)
    setForm({
      moodScore:       data.moodScore,
      energyScore:     data.energyScore,
      sleepHours:      data.sleepHours,
      waterGlasses:    data.waterGlasses,
      sunlightMinutes: data.sunlightMinutes,
      stressLevel:     data.stressLevel,
      symptoms:        data.symptoms   ?? [],
      foodGroups:      data.foodGroups ?? [],
      notes:           data.notes      ?? '',
    })
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (hasFetched.current) return
    hasFetched.current = true

    loadToday()
  }, [authLoading, loadToday])

  const patch = (updates: Partial<CheckInFormData>) => {
    setIsTouched(true)
    setForm(prev => ({ ...prev, ...updates }))
  }

  const save = async (): Promise<boolean> => {
    if (form.moodScore === null || form.energyScore === null) {
      setError(form.moodScore === null
        ? 'Pick the face that feels closest first. The rest can stay blank.'
        : 'Give energy a rough guess too. Everything else can stay blank.')
      return false
    }
    setLoading(true)
    setError(null)
    const { error: saveError } = await saveCheckIn(form, day)
    setLoading(false)
    if (saveError) { setError(saveError); return false }
    return true
  }

  const handleSubmit = async () => { if (await save()) setSuccess(true) }

  // Leaves only once it's kept. With nothing changed there is nothing to keep.
  const handleSaveAndClose = async () => {
    if (!isTouched || await save()) router.push('/dashboard')
  }

  const pageRef = useRef<HTMLDivElement>(null)
  useInkEntrance(pageRef, !initialLoading && !loadFailed && !success)

  if (success) return <SaveSuccess />

  if (initialLoading) {
    return (
      <div className="checkin-page" style={{ maxWidth: 760, display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
        <p style={{ color: 'var(--ink-muted)', fontSize: 15 }}>Finding today&rsquo;s entry&hellip;</p>
      </div>
    )
  }

  if (loadFailed) return <DashboardError onRetry={loadToday} />

  const { m, d } = parseIso(day)
  const shortDate = `${MONTHS_SHORT[m]} ${d}`

  return (
    // data-enter wrappers stagger in once the form mounts (GSAP, use-ink-entrance)
    <div className="checkin-page" style={{ maxWidth: 760 }} ref={pageRef}>

      {/* Header — date eyebrow left, handwritten date right */}
      <div data-enter style={{ display: 'flex', alignItems: 'flex-end', gap: 20 }}>
        <div style={{ flex: 1 }}>
          <div className="eyebrow" style={{ marginBottom: 6 }}>Today, just for a second</div>
          <h1 className="serif" style={{
            fontSize: 32, fontWeight: 400, fontStyle: 'italic',
            margin: 0, color: 'var(--ink)',
          }}>
            {isEdit ? 'Still with you.' : 'How are you, really?'}
          </h1>
        </div>
        <div className="hand" style={{ fontSize: 20, color: 'var(--ink-muted)', transform: 'rotate(-3deg)' }}>
          {shortDate}
        </div>
      </div>

      {/* Mood picker — InkCard applied inside MoodPickerRow */}
      <div data-enter>
        <MoodPickerRow
          value={form.moodScore}
          onChange={v => patch({ moodScore: v })}
        />
      </div>

      {/* Symptoms — InkCard applied inside ChipMultiSelect */}
      <div data-enter>
        <ChipMultiSelect
          label="Body & mind notes"
          subtitle="Tap anything that's true today. None of this is a diagnosis — just notes for you."
          options={SYMPTOM_OPTIONS}
          selected={form.symptoms}
          onChange={v => patch({ symptoms: v })}
        />
      </div>

      {/* Sliders — grouped in one InkCard (wrapped: InkCard root has its own transform transition) */}
      <div data-enter>
      <InkCard hand handIntensity={2.4} style={{ padding: 28 }}>
        <div className="eyebrow" style={{ marginBottom: 4 }}>The little things</div>
        <p style={{ fontSize: 14, color: 'var(--ink-muted)', margin: '0 0 18px', lineHeight: 1.55 }}>
          Energy, and whatever else you remember. Anything you leave alone stays blank.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <EnergyRow      value={form.energyScore}     onChange={v => patch({ energyScore: v })}     onClear={() => patch({ energyScore: null })} />
          <SleepRow       value={form.sleepHours}      onChange={v => patch({ sleepHours: v })}      onClear={() => patch({ sleepHours: null })} />
          <WaterRow       value={form.waterGlasses}    onChange={v => patch({ waterGlasses: v })}    onClear={() => patch({ waterGlasses: null })} />
          <SunlightRow    value={form.sunlightMinutes} onChange={v => patch({ sunlightMinutes: v })} onClear={() => patch({ sunlightMinutes: null })} />
          <StressRow      value={form.stressLevel}     onChange={v => patch({ stressLevel: v })}     onClear={() => patch({ stressLevel: null })} />
        </div>
      </InkCard>
      </div>

      {/* Food groups — InkCard applied inside ChipMultiSelect */}
      <div data-enter>
        <ChipMultiSelect
          label="What did you eat today?"
          options={FOOD_GROUP_OPTIONS}
          selected={form.foodGroups}
          onChange={v => patch({ foodGroups: v })}
        />
      </div>

      {/* Notes — InkCard applied inside NotesField */}
      <div data-enter>
        <NotesField
          value={form.notes}
          onChange={v => patch({ notes: v })}
        />
      </div>

      {/* Error */}
      {error && (
        <FormError>{error}</FormError>
      )}

      {/* Submit */}
      <div data-enter style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingBottom: 32 }}>
        <InkButton variant="ghost" onClick={handleSaveAndClose} disabled={loading}>Save & close</InkButton>
        <InkButton
          variant="primary"
          icon={<Icon.Check size={16} />}
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? 'Saving…' : isEdit ? 'Update entry' : 'Save today\'s entry'}
        </InkButton>
      </div>
    </div>
  )
}

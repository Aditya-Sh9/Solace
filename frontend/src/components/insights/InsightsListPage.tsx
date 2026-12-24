'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { getInsights } from '@/src/lib/api/insights'
import type { Insight } from '@/src/types/insight'
import InsightCard from '@/src/components/ui/InsightCard'
import type { InsightType } from '@/src/components/ui/InsightCard'
import InsightsHeader from './InsightsHeader'
import InsightsEmpty  from './InsightsEmpty'
import RefreshButton  from './RefreshButton'
import RefreshNote    from './RefreshNote'
import { useInkEntrance } from '@/src/hooks/use-ink-entrance'
import InkCard   from '@/src/components/ui/InkCard'
import InkButton from '@/src/components/ui/InkButton'

export default function InsightsListPage() {
  const hasFetched = useRef(false)
  const [insights, setInsights]   = useState<Insight[]>([])
  const [loading,  setLoading]    = useState(true)
  const [error,    setError]      = useState(false)
  const [hasData,  setHasData]    = useState(true) // assume enough data until API says otherwise
  const [note,     setNote]       = useState<string | null>(null)

  const fetchInsights = useCallback(async () => {
    setLoading(true)
    setError(false)
    const { data, error: fetchError } = await getInsights({ limit: 20 })
    setLoading(false)
    if (fetchError || !data) { setError(true); return }
    setInsights(data)
  }, [])

  useEffect(() => {
    if (hasFetched.current) return
    hasFetched.current = true
    fetchInsights()
  }, [fetchInsights])

  function handleRefreshed(fresh: Insight[]) {
    if (fresh.length === 0) setHasData(false)
    else setInsights(prev => [...fresh, ...prev])
  }

  const pageRef = useRef<HTMLDivElement>(null)
  useInkEntrance(pageRef, !loading && !error)

  if (loading) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px' }}>
        <InsightsHeader />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{
              height: 100, borderRadius: '18px 16px 20px 17px / 17px 18px 16px 19px',
              background: 'var(--surface)', animation: 'ink-pulse 1.6s ease infinite',
            }} />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px' }}>
        <InsightsHeader />
        <InkCard variant="soft" style={{ padding: '28px 32px', maxWidth: 480 }}>
          <p style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 500, color: 'var(--ink)' }}>
            Something got in the way.
          </p>
          <p style={{ margin: '0 0 20px', fontSize: 15, color: 'var(--ink-soft)', lineHeight: 1.55 }}>
            Not your fault — try again in a moment?
          </p>
          <InkButton variant="ghost" onClick={() => { hasFetched.current = false; fetchInsights() }}>Try again</InkButton>
        </InkCard>
      </div>
    )
  }

  // GSAP enters the header + empty state; the cards keep their Framer stagger
  return (
    <div ref={pageRef} style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px' }}>
      <div data-enter style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: note ? 16 : 32, flexWrap: 'wrap' }}>
        <InsightsHeader bottom={0} />
        <div style={{ marginLeft: 'auto', paddingTop: 6 }}>
          <RefreshButton onRefreshed={handleRefreshed} onMessage={setNote} />
        </div>
      </div>
      {note && <div style={{ marginBottom: 24 }}><RefreshNote message={note} /></div>}

      {insights.length === 0 ? (
        <div data-enter>
          <InsightsEmpty hasEnoughData={hasData} onRefreshed={handleRefreshed} />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {insights.map((insight, i) => (
            <Link
              key={insight.id}
              href={`/insights/${insight.id}`}
              style={{ textDecoration: 'none', display: 'block' }}
            >
              <InsightCard
                id={insight.id}
                type={insight.type as InsightType}
                title={insight.title}
                body={insight.body}
                flags={insight.flags}
                delay={i * 0.06}
              />
            </Link>
          ))}
        </div>
      )}

      <p className="insights-privacy">
        Put together on our own servers. We don&apos;t send your check-ins to any AI company. <Link href="/privacy">How that works</Link>
      </p>
    </div>
  )
}

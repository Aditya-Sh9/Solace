// Disclaimer: one-time header on /insights page only (per plan decision)
// Built from inferred design language — no screens-insights.jsx reference exists.
// See frontend/design-reference/MISSING_REFERENCES.md
// `bottom` is 0 when the header shares a row with the refresh button (that row owns the spacing).
export default function InsightsHeader({ bottom = 32 }: { bottom?: number }) {
  return (
    <div style={{ marginBottom: bottom, flex: '1 1 340px', minWidth: 0 }}>
      <h1 className="serif" style={{
        fontSize: 36,
        fontWeight: 400,
        margin: '0 0 10px',
        color: 'var(--ink)',
        lineHeight: 1.1,
      }}>
        Your patterns, so far.
      </h1>
      <p className="hand" style={{
        fontFamily: 'var(--font-hand)',
        fontSize: 17,
        color: 'var(--ink-muted)',
        fontStyle: 'italic',
        margin: 0,
        lineHeight: 1.5,
        maxWidth: 520,
      }}>
        These are gentle observations, not medical advice.{' '}
        Always trust your own body first.
      </p>
    </div>
  )
}

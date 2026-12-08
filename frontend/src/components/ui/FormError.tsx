// A calm but noticeable error line: ink text at weight 500 plus a small hand-drawn marker.
// The palette has no alarm colour on purpose (design-ideology: warm, never clinical), so this earns
// attention from weight and a mark instead of red. role="alert" makes screen readers announce it.
import type { ReactNode } from 'react'

export default function FormError({ children }: { children: ReactNode }) {
  return (
    <p className="form-error" role="alert">
      <svg className="form-error-mark" width="16" height="16" viewBox="0 0 16 16" fill="none"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <path d="M8 1.6c3.6-.2 6.5 2.6 6.4 6.3-.1 3.6-2.9 6.5-6.5 6.4C4.3 14.2 1.5 11.3 1.6 7.8 1.7 4.3 4.5 1.8 8 1.6Z" />
        <path d="M8 4.8v4" />
        <path d="M8 11.2v.1" />
      </svg>
      <span>{children}</span>
    </p>
  )
}

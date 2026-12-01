'use client'
// Every payment in the app looks the same: a lime button. Full size says what you pay for with the amount under it
// ("Pay now" / "$89.00"); the small one in a list row is one line ("Pay $22.00"). The grey "other" look is only for
// a second choice next to a lime one (Pay all weeks next to Pay this week).
import type { CSSProperties } from 'react'

// The label for money still to pay, everywhere (amber: lime is only ever a button). Paid is the green money bubble.
export const DUE_CHIP: CSSProperties = { background: 'var(--amber-muted)', color: 'var(--busy-amber)', border: '1px solid rgba(245,158,11,.45)' }

export default function PayButton({ label, amount, onClick, busy = false, busyText = 'Opening payment…', disabled = false, size = 'full', variant = 'pay', testId, ariaLabel, className = '' }: {
  label: string; amount?: string | null; onClick: () => void; busy?: boolean; busyText?: string; disabled?: boolean
  size?: 'full' | 'small'; variant?: 'pay' | 'other'; testId?: string; ariaLabel?: string; className?: string
}) {
  const look: CSSProperties = variant === 'pay'
    ? { background: '#d4f53c', color: '#17240a', border: '1px solid #d4f53c' }
    : { background: 'var(--bg-raised)', color: 'var(--text-primary)', border: '1px solid var(--border)' }
  if (size === 'small') {
    return (
      <button type="button" onClick={onClick} disabled={busy || disabled} data-testid={testId} aria-label={ariaLabel}
        className={`inline-flex items-center justify-center rounded-[12px] px-3.5 text-[12.5px] font-black whitespace-nowrap disabled:opacity-50 ${className}`}
        style={{ ...look, minHeight: 36 }}>
        {busy ? 'Opening…' : `${label}${amount ? ` ${amount}` : ''}`}
      </button>
    )
  }
  return (
    <button type="button" onClick={onClick} disabled={busy || disabled} data-testid={testId} aria-label={ariaLabel}
      className={`w-full inline-flex flex-col items-center justify-center rounded-[16px] px-4 leading-tight disabled:opacity-50 ${className}`}
      style={{ ...look, minHeight: 56 }}>
      {busy ? <span className="text-[15px] font-black">{busyText}</span> : (
        <>
          <span className="text-[15px] font-black">{label}</span>
          {amount && <span className="text-[12.5px] font-extrabold" style={{ opacity: 0.75 }}>{amount}</span>}
        </>
      )}
    </button>
  )
}

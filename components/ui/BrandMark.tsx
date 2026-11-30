// The PadelMate ball and name, used on the public pages (a club's page, log in, sign up). `size` is the text size in px;
// the ball scales with it. `stacked` puts a bigger ball above the name, for the middle of a log-in screen.
import { useId } from 'react'

export function PadelBall({ size = 24 }: { size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0 }}>
      <defs>
        <radialGradient id={`pb${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#f4ff8a" />
          <stop offset="1" stopColor="#9bc41a" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#pb${id})`} />
      <path d="M 50 4 C 20 20, 20 40, 50 50 C 80 60, 80 80, 50 96" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" transform="rotate(25 50 50)" />
      <ellipse cx="34" cy="28" rx="14" ry="9" fill="white" opacity="0.3" transform="rotate(-25 34 28)" />
    </svg>
  )
}

export default function BrandMark({ size = 14, stacked = false, onBlue = false }: { size?: number; stacked?: boolean; onBlue?: boolean }) {
  const mate = onBlue ? '#cfe0ff' : 'var(--brand-primary-text)'
  if (stacked) {
    return (
      <div className="flex flex-col items-center" style={{ gap: 8 }}>
        <PadelBall size={size * 1.8} />
        <div style={{ fontSize: size, fontWeight: 900, letterSpacing: '-0.01em', userSelect: 'none' }}>PADEL<span style={{ color: mate }}>MATE</span></div>
      </div>
    )
  }
  return (
    <span className="inline-flex items-center" style={{ gap: 8, fontWeight: 900, letterSpacing: '0.14em', fontSize: size, userSelect: 'none' }}>
      <PadelBall size={Math.round(size * 1.6)} />
      <span>PADEL<span style={{ color: mate }}>MATE</span></span>
    </span>
  )
}

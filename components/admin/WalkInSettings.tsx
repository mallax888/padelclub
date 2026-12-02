'use client'
// Club settings, owners only: whether the front desk may take a walk-in's payment at the counter (cash or the club's own
// EFTPOS). Off unless the owner switches it on: then the desk sees that one booking's price, to charge it.
import { useState } from 'react'
import toast from 'react-hot-toast'

export default function WalkInSettings({ venueSlug, counter }: { venueSlug: string; counter: boolean }) {
  const [on, setOn] = useState(counter)
  const [busy, setBusy] = useState(false)
  async function flip() {
    setBusy(true)
    const res = await fetch('/api/admin/walk-in', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ venueSlug, counter: !on }) }).catch(() => null)
    const d = res ? await res.json().catch(() => ({})) : {}
    setBusy(false)
    if (!res?.ok) { toast.error(d.error ?? 'Could not save that. Please try again.'); return }
    setOn(!on); toast.success(!on ? 'Front desk can now take payment at the counter.' : 'Walk-ins now pay on their own phone.')
  }
  return (
    <div className="rounded-[20px] p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }} data-testid="walk-in-settings">
      <div className="text-[11px] font-extrabold uppercase" style={{ letterSpacing: '0.12em', color: 'var(--text-subtle)' }}>Walk-ins</div>
      <p className="text-[13px] mt-2" style={{ color: 'var(--text-muted)' }}>Your front desk books people standing at the counter with + Walk-in booking. They pay by scanning a code on the desk&apos;s screen, on their own phone. The desk never sees a price.</p>
      <div className="flex items-center justify-between gap-4 mt-4">
        <div>
          <div className="text-[14.5px] font-black" style={{ color: 'var(--text-primary)' }}>Allow &quot;Paid at the counter&quot;</div>
          <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>Cash or your own EFTPOS. The desk sees that booking&apos;s price to charge it. No money goes through PadelMate, so you reconcile it yourself.</div>
        </div>
        <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={flip} data-testid="walk-in-counter-switch"
          className="relative shrink-0 rounded-full transition-colors disabled:opacity-50" style={{ width: 48, height: 28, background: on ? '#22b06c' : 'var(--bg-raised)', border: '1px solid var(--border)' }}>
          <span className="absolute top-[2px] rounded-full bg-white transition-all" style={{ width: 22, height: 22, left: on ? 23 : 2, boxShadow: '0 1px 3px rgba(0,0,0,.25)' }} />
        </button>
      </div>
    </div>
  )
}

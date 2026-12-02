'use client'
// Home, for a player who joined before mobiles were asked for: add one, for game reminders, and say yes (or not) to
// specials. Goes away once saved.
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { countryForSlug, mobileExample, normalizeMobile } from '@/lib/phone'

export default function AddMobileCard({ homeSlug }: { homeSlug: string | null }) {
  const router = useRouter()
  const country = countryForSlug(homeSlug)
  const [mobile, setMobile] = useState('')
  const [offers, setOffers] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const ok = normalizeMobile(mobile, country) !== null
  if (done) return null

  async function save() {
    setBusy(true)
    const res = await fetch('/api/profile/mobile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mobile, offers }) }).catch(() => null)
    const d = res ? await res.json().catch(() => ({})) : {}
    setBusy(false)
    if (!res?.ok) { toast.error(d.error ?? 'Could not save your number. Please try again.'); return }
    toast.success('Saved. We\'ll text you before your games.')
    setDone(true); router.refresh()
  }

  return (
    <div className="rounded-[20px] p-4 mb-4" style={{ background: 'var(--bg-surface)', border: '1px solid rgba(34,176,108,.45)' }} data-testid="add-mobile">
      <div className="text-[16px] font-black" style={{ color: 'var(--text-primary)' }}>📱 Add your mobile</div>
      <p className="text-[13.5px] mt-1" style={{ color: 'var(--text-muted)' }}>We text you a reminder before each game. Only your club sees it, never other players.</p>
      <input type="tel" inputMode="tel" autoComplete="tel" value={mobile} onChange={e => setMobile(e.target.value)} placeholder={mobileExample(country)}
        className="input w-full mt-3" data-testid="add-mobile-input" />
      <label className="flex items-start gap-3 mt-3 cursor-pointer text-[13.5px]" style={{ color: 'var(--text-primary)' }}>
        <input type="checkbox" checked={offers} onChange={e => setOffers(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0" style={{ accentColor: '#22b06c' }} data-testid="add-mobile-offers" />
        <span><b>Text me specials and offers</b> from my club. <span style={{ color: 'var(--text-muted)' }}>Reply STOP any time.</span></span>
      </label>
      <button type="button" onClick={save} disabled={!ok || busy} className="btn-main btn-main-lime mt-3 w-full disabled:opacity-50" style={{ borderRadius: 16 }} data-testid="add-mobile-save">
        {busy ? 'Saving…' : 'Save my number'}
      </button>
    </div>
  )
}

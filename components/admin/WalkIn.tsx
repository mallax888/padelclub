'use client'
// Walk-in booking: the front desk books a court for someone standing at the counter. Pick the time, who is playing
// (one of the club's players, or someone new with a name and a mobile) and how they pay: by scanning a code on this
// screen and paying on their own phone, or at the counter when the owner allows it. The desk never sees a price,
// except to charge it at the counter. An unpaid walk-in is let go after 20 minutes, like any unpaid booking.
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import Sheet, { Choice, SheetLabel } from '@/components/ui/Sheet'
import { fmtClock } from '@/lib/clock'
import { freeStarts, WALK_IN_LENGTHS } from '@/lib/walk-in'

type Plan = {
  date: string; today: string; tomorrow: string; open: boolean; hours: { open: string; close: string } | null; from: number
  courts: { id: string; name: string }[]; busy: { court_id: string; start: number; end: number }[]
  players: { id: string; name: string; games: number; masked: string; digits: string }[]; counter: boolean; example: string
}
type Done = { kind: 'scan'; id: string; payUrl: string; who: string; court: string; time: string } | { kind: 'counter'; who: string; court: string; time: string; charge: string }

const ROW = { background: 'var(--bg-surface)', border: '1px solid var(--border)' } as const
const PICKED_ROW = { background: 'var(--bg-surface)', border: '2px solid var(--text-primary)' } as const

export function WalkInButton({ venueSlug, className = '', testId = 'walk-in-open' }: { venueSlug: string; className?: string; testId?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={`btn-main btn-main-lime ${className}`} style={{ borderRadius: 16 }} onClick={() => setOpen(true)} data-testid={testId}>+ Walk-in booking</button>
      {open && <WalkInSheet venueSlug={venueSlug} onClose={() => setOpen(false)} />}
    </>
  )
}

export default function WalkInSheet({ venueSlug, onClose }: { venueSlug: string; onClose: () => void }) {
  const router = useRouter()
  const [day, setDay] = useState<'today' | 'tomorrow'>('today')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [minutes, setMinutes] = useState<number>(90)
  const [time, setTime] = useState<string | null>(null)
  const [court, setCourt] = useState<string>('any')
  const [q, setQ] = useState('')
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [pay, setPay] = useState<'scan' | 'counter'>('scan')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Done | null>(null)

  useEffect(() => {
    let live = true
    setPlan(null)
    const date = day === 'tomorrow' ? 'tomorrow' : 'today'
    fetch(`/api/admin/walk-in?venueSlug=${encodeURIComponent(venueSlug)}&date=${date}`).then(r => r.json()).then(d => {
      if (!live) return
      if (d.error) { toast.error(d.error); return }
      setPlan(d)
    }).catch(() => toast.error('Could not load the courts. Please try again.'))
    return () => { live = false }
  }, [venueSlug, day])

  const starts = useMemo(() => plan?.hours
    ? freeStarts({ courts: plan.courts.map(c => c.id), busy: plan.busy, open: plan.hours.open, close: plan.hours.close, minutes, from: plan.from })
    : [], [plan, minutes])
  useEffect(() => { if (time && !starts.some(s => s.time === time)) { setTime(null); setCourt('any') } }, [starts, time])
  const freeCourts = time ? plan?.courts.filter(c => starts.find(s => s.time === time)?.courts.includes(c.id)) ?? [] : []

  const matches = useMemo(() => {
    if (!plan) return []
    const t = q.trim().toLowerCase(), digits = q.replace(/\D/g, '')
    const list = !t ? [...plan.players].sort((a, b) => b.games - a.games)
      : plan.players.filter(p => p.name.toLowerCase().includes(t) || (digits.length >= 3 && p.digits.includes(digits)))
    return list.slice(0, 5)
  }, [plan, q])
  const picked = plan?.players.find(p => p.id === playerId) ?? null
  const whoOk = isNew ? name.trim().length >= 2 && mobile.replace(/\D/g, '').length >= 8 : !!playerId
  const ready = !!plan && !!time && whoOk && !busy
  // A greyed-out button says what is still missing, so nobody is left wondering why it won't book.
  const missing = !plan ? 'Loading…' : !time ? 'Pick a start time' : !whoOk ? (isNew ? 'Add their name and mobile' : 'Pick who is playing') : null

  async function book() {
    if (!plan || !time) return
    setBusy(true)
    const res = await fetch('/api/admin/walk-in', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ venueSlug, date: plan.date, time, minutes, courtId: court, pay, ...(isNew ? { guest: { name, mobile } } : { playerId }) }),
    }).catch(() => null)
    const d = res ? await res.json().catch(() => ({})) : {}
    setBusy(false)
    if (!res?.ok) { toast.error(d.error ?? 'Could not make the booking. Please try again.'); return }
    const when = `${plan.date === plan.today ? 'today' : 'tomorrow'} ${fmtClock(time)}`
    setDone(pay === 'counter' ? { kind: 'counter', who: d.who, court: d.court, time: when, charge: d.charge } : { kind: 'scan', id: d.id, payUrl: d.payUrl, who: d.who, court: d.court, time: when })
    router.refresh()
  }

  if (done) return <WalkInDone done={done} onClose={() => { onClose(); router.refresh() }} />

  return (
    <Sheet label="Walk-in booking" title="Book a court for someone here" action={busy ? 'Booking…' : missing ?? 'Book it'} onAction={book} disabled={!ready} busy={busy} onClose={onClose} testId="walk-in-sheet">
      <SheetLabel>Day</SheetLabel>
      <div className="flex gap-2">
        <Choice on={day === 'today'} onClick={() => setDay('today')} testId="walk-in-today">Today</Choice>
        <Choice on={day === 'tomorrow'} onClick={() => setDay('tomorrow')} testId="walk-in-tomorrow">Tomorrow</Choice>
      </div>

      <SheetLabel>How long</SheetLabel>
      <div className="flex gap-2">
        {WALK_IN_LENGTHS.map(m => <Choice key={m} on={minutes === m} onClick={() => setMinutes(m)} testId={`walk-in-len-${m}`}>{m} min</Choice>)}
      </div>

      <SheetLabel>Start time</SheetLabel>
      {!plan ? <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }}>Loading the courts…</p>
        : !plan.open ? <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }}>Booking is switched off for this club.</p>
        : starts.length === 0 ? <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }} data-testid="walk-in-none">No court is free for {minutes} minutes {day === 'today' ? 'for the rest of today' : 'tomorrow'}.</p>
        : (
          <div className="flex flex-wrap gap-2" data-testid="walk-in-times">
            {starts.map(s => <Choice key={s.time} on={time === s.time} onClick={() => { setTime(s.time); setCourt('any') }} testId="walk-in-time">{fmtClock(s.time)}</Choice>)}
          </div>
        )}

      {time && freeCourts.length > 1 && (<>
        <SheetLabel>Court</SheetLabel>
        <div className="flex flex-wrap gap-2">
          <Choice on={court === 'any'} onClick={() => setCourt('any')}>Any free court</Choice>
          {freeCourts.map(c => <Choice key={c.id} on={court === c.id} onClick={() => setCourt(c.id)} testId="walk-in-court">{c.name}</Choice>)}
        </div>
      </>)}

      <SheetLabel>Who is playing</SheetLabel>
      {!isNew ? (<>
        <input className="input w-full" placeholder="Name or phone number" value={q} onChange={e => { setQ(e.target.value); setPlayerId(null) }} data-testid="walk-in-search" />
        <div className="flex flex-col gap-1.5 mt-2">
          {(picked ? [picked] : matches).map(p => (
            <button key={p.id} type="button" onClick={() => setPlayerId(playerId === p.id ? null : p.id)} className="flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-left"
              style={playerId === p.id ? PICKED_ROW : ROW} data-testid="walk-in-player">
              <span className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-black shrink-0" style={{ background: 'var(--brand-primary-muted)', color: 'var(--brand-primary-text)' }}>{p.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-black truncate" style={{ color: 'var(--text-primary)' }}>{p.name}</span>
                <span className="block text-[12px]" style={{ color: 'var(--text-muted)' }}>{p.games ? `Played here ${p.games} ${p.games === 1 ? 'time' : 'times'}` : 'Not played here yet'}{p.masked ? ` · ${p.masked}` : ''}</span>
              </span>
              {playerId === p.id && <span className="text-[15px] font-black" style={{ color: '#22b06c' }}>✓</span>}
            </button>
          ))}
          {!picked && q.trim() && matches.length === 0 && <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>No player found by that name or number.</p>}
          <button type="button" onClick={() => { setIsNew(true); setPlayerId(null); if (q.trim() && !/\d/.test(q)) setName(q.trim()) }} className="flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-left"
            style={{ ...ROW, borderStyle: 'dashed' }} data-testid="walk-in-new">
            <span className="w-8 h-8 rounded-full grid place-items-center text-[15px] font-black shrink-0" style={{ background: 'var(--bg-raised)', color: 'var(--text-primary)' }}>+</span>
            <span><span className="block text-[14px] font-black" style={{ color: 'var(--text-primary)' }}>Someone new</span><span className="block text-[12px]" style={{ color: 'var(--text-muted)' }}>Just a name and a mobile number</span></span>
          </button>
        </div>
      </>) : (
        <div className="flex flex-col gap-2">
          <input className="input w-full" placeholder="Their name" value={name} onChange={e => setName(e.target.value)} autoComplete="off" data-testid="walk-in-name" />
          <input className="input w-full" type="tel" inputMode="tel" placeholder={`Mobile, like ${plan?.example ?? '021 123 4567'}`} value={mobile} onChange={e => setMobile(e.target.value)} autoComplete="off" data-testid="walk-in-mobile" />
          <button type="button" onClick={() => setIsNew(false)} className="text-[13px] font-bold text-left" style={{ color: 'var(--label-blue)' }}>‹ Pick one of the club's players instead</button>
        </div>
      )}

      <SheetLabel>How do they pay?</SheetLabel>
      <div className="flex flex-col gap-1.5">
        {([
          ['scan', 'Scan to pay, here', 'A code shows on this screen. They scan it and pay on their own phone.', true],
          ['counter', 'Paid at the counter', 'Cash or your EFTPOS machine. Shows the price so you can charge it.', !!plan?.counter],
          ['text', 'Text them a pay link', 'Coming soon, once texts are switched on.', false],
        ] as const).filter(([k, , , on]) => k !== 'counter' || on).map(([k, t, sub, on]) => (
          <button key={k} type="button" disabled={!on} onClick={() => { if (on && (k === 'scan' || k === 'counter')) setPay(k) }} className="grid grid-cols-[22px_1fr] gap-2.5 rounded-[14px] px-3 py-2.5 text-left disabled:opacity-50"
            style={(pay as string) === k ? PICKED_ROW : ROW} data-testid={`walk-in-pay-${k}`}>
            <span className="w-5 h-5 rounded-full mt-0.5" style={{ border: (pay as string) === k ? '6px solid var(--text-primary)' : '2px solid var(--border)' }} />
            <span><span className="block text-[14px] font-black" style={{ color: 'var(--text-primary)' }}>{t}</span><span className="block text-[12.5px]" style={{ color: 'var(--text-muted)' }}>{sub}</span></span>
          </button>
        ))}
      </div>
      <p className="text-[12.5px] mt-3" style={{ color: 'var(--text-muted)' }}>An unpaid walk-in holds the court for 20 minutes, then it goes back on sale.</p>
    </Sheet>
  )
}

function WalkInDone({ done, onClose }: { done: Done; onClose: () => void }) {
  const [svg, setSvg] = useState('')
  const [state, setState] = useState<'waiting' | 'paid' | 'released'>(done.kind === 'counter' ? 'paid' : 'waiting')
  useEffect(() => {
    if (done.kind !== 'scan') return
    QRCode.toString(done.payUrl, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then(s => setSvg(s.replace('<svg ', '<svg style="width:100%;height:100%;display:block" '))).catch(() => {})
    let live = true
    const tick = async () => {
      const d = await fetch(`/api/admin/walk-in?booking=${done.id}`).then(r => r.json()).catch(() => null)
      if (!live || !d) return
      if (d.paid) setState('paid'); else if (d.released) setState('released')
    }
    const t = setInterval(tick, 3000)
    return () => { live = false; clearInterval(t) }
  }, [done])

  if (done.kind === 'counter') {
    return (
      <Sheet label="Walk-in booking" title={`${done.who} is booked`} action="Done" cancelText="Close" onAction={onClose} onClose={onClose} testId="walk-in-done">
        <p className="text-[14px] mt-3" style={{ color: 'var(--text-muted)' }}>{done.court}, {done.time}.</p>
        <div className="rounded-[16px] p-4 mt-3 text-center" style={{ background: 'var(--bg-base)', border: '1px solid var(--border)' }} data-testid="walk-in-charge">
          <div className="text-[13px] font-bold" style={{ color: 'var(--text-muted)' }}>Charge on your machine</div>
          <div className="text-[32px] font-black" style={{ color: 'var(--text-primary)' }}>{done.charge}</div>
        </div>
      </Sheet>
    )
  }
  return (
    <Sheet label="Walk-in booking" title={state === 'paid' ? `${done.who} has paid` : `Scan to pay, ${done.who}`} action="Done" cancelText="Close" onAction={onClose} onClose={onClose} testId="walk-in-done">
      <p className="text-[14px] mt-2" style={{ color: 'var(--text-muted)' }}>{done.court}, {done.time}.{state === 'waiting' ? <> Turn the screen round: they open their phone&apos;s camera and point it at the code.</> : null}</p>
      {state !== 'paid' && <div className="mx-auto mt-4 rounded-2xl bg-white p-3" style={{ width: 200, height: 200 }} dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="Code to pay for the court" data-testid="walk-in-qr" />}
      <div className="rounded-[14px] px-4 py-3 mt-4 text-[14px] font-extrabold text-center" data-testid="walk-in-state" data-state={state}
        style={state === 'paid' ? { background: 'rgba(34,176,108,.14)', color: '#22b06c', border: '1px solid rgba(34,176,108,.45)' }
          : state === 'released' ? { background: 'rgba(239,68,68,.12)', color: '#ef6b6b', border: '1px solid rgba(239,68,68,.4)' }
          : { background: 'rgba(245,158,11,.14)', color: '#f59e0b', border: '1px solid rgba(245,158,11,.45)' }}>
        {state === 'paid' ? '✓ Paid. The court is booked.' : state === 'released' ? 'Not paid in time. The court is free again.' : 'Waiting for payment…'}
      </div>
    </Sheet>
  )
}

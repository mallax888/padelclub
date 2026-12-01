'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { formatPrice, type CurrencyCode } from '@/lib/currency'

type RosterPlayer = {
  id: string
  playerId: string | null
  rowId: string | null
  name: string
  role: 'organizer' | 'invited' | 'joined'
  replacedName: string | null
  paymentStatus?: string
  amount?: number
  joinStatus?: string | null
}

type NoShow = { available: boolean; at: string | null; started: boolean }
type RosterResponse =
  | { type: 'split'; players: RosterPlayer[]; priceNzd?: number; paidTotal?: number; noShow?: NoShow }
  | { type: 'open_play'; players: RosterPlayer[]; priceNzd?: number; noShow?: NoShow }

const STATUS_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  paid: { label: 'Paid', bg: 'var(--brand-primary-muted)', color: 'var(--brand-primary-text)' },
  pending: { label: 'Pending', bg: '#F59E0B26', color: '#F59E0B' },
  accepted: { label: 'Joined', bg: 'var(--brand-primary-muted)', color: 'var(--brand-primary-text)' },
}

export default function BookingRosterModal({
  bookingId,
  title,
  subtitle,
  currency,
  onClose,
  inline = false,
}: {
  bookingId: string
  title: string
  subtitle: string
  currency: CurrencyCode
  onClose: () => void
  // Rendered in the page's own flow, beside the board, rather than as an
  // overlay on top of it. No backdrop and no fixed positioning, so the
  // dashboard can make room for it instead of being covered by it.
  inline?: boolean
}) {
  const [data, setData] = useState<RosterResponse | null>(null)
  const [noShowBusy, setNoShowBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replacingRowId, setReplacingRowId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<{ id: string; full_name: string | null; nickname: string | null }[]>([])
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)

  const setNoShow = async (value: boolean) => {
    setNoShowBusy(true)
    try {
      const res = await fetch('/api/admin/booking-no-show', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookingId, noShow: value }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) toast.error(d.error ?? 'Could not save.')
      else { toast.success(value ? 'Marked as a no-show' : 'No-show mark removed'); await load() }
    } catch { toast.error('Could not save. Check your connection and try again.') }
    setNoShowBusy(false)
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/booking-roster?bookingId=${bookingId}`)
      const json = await res.json()
      if (json.error) setError(json.error)
      else { setData(json); setError(null) }
    } catch {
      setError('Could not load roster')
    }
  }, [bookingId])

  useEffect(() => { load() }, [load])

  // Searches every member rather than the admin page's own list. That list is
  // loaded with .eq('role', 'member') and narrowed by the staff member's venue
  // or country scope, so a profile whose role was never set to exactly
  // 'member' could not be found here at all -- typing a letter turned up one
  // name when it should have turned up a dozen. The seat is being handed to a
  // person, not to a role, so this asks the same endpoint the booking flow's
  // split picker uses.
  useEffect(() => {
    const term = search.trim()
    if (term.length < 2) { setResults([]); return }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/players/search?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        const body = await res.json()
        setResults(body.players ?? [])
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setResults([])
      } finally {
        setSearching(false)
      }
    }, 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [search])

  const replacePlayer = async (rowId: string, newPlayerId: string) => {
    if (!data) return
    setSaving(true)
    const res = await fetch('/api/admin/replace-player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: data.type === 'split' ? 'split' : 'open_match', rowId, newPlayerId }),
    })
    const json = await res.json()
    setSaving(false)
    if (!res.ok) {
      toast.error(json.error ?? 'Could not replace that player')
      return
    }
    toast.success('Seat transferred')
    setReplacingRowId(null)
    setSearch('')
    load()
  }

  // Anyone already on this booking is excluded: giving them a second seat
  // would list them twice and double-count them in the collected total.
  const alreadyOnBooking = new Set((data?.players ?? []).map(p => p.playerId).filter(Boolean) as string[])
  const memberMatches = results.filter(m => !alreadyOnBooking.has(m.id))

  return (
    // Sat dead centre, over the board it describes -- so checking a booking
    // meant covering the grid you were reading it against. On a wide screen it
    // now sits against the right edge with a much lighter scrim, leaving the
    // calendar visible behind it. On a phone there is no room to be out of the
    // way, so it stays a sheet, anchored to the bottom where a thumb is.
    <Shell inline={inline} onClose={onClose}>
        <div className="flex items-start justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          {/* A heading of its own, so the panel reads as a section of the page
              rather than a card that appeared. "Booking details" rather than
              "Who's playing" because it already carries payment status and the
              total collected, and will likely grow further. */}
          <div className="min-w-0">
            <div className="font-bold text-sm" style={{ color: 'var(--text-primary)', borderLeft: '3px solid var(--brand-primary)', paddingLeft: 8 }}>
              Booking details
            </div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-primary)', paddingLeft: 11 }}>{title}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)', paddingLeft: 11 }}>{subtitle}</div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>✕</button>
        </div>

        <div className="px-2 py-2 overflow-y-auto">
          {error ? (
            <div className="px-3 py-6 text-sm text-center" style={{ color: 'var(--text-subtle)' }}>{error}</div>
          ) : !data ? (
            <div className="px-3 py-6 text-sm text-center" style={{ color: 'var(--text-subtle)' }}>Loading…</div>
          ) : (
            data.players.map(p => {
              const statusKey = data.type === 'split' ? p.paymentStatus : (p.joinStatus ?? 'accepted')
              const badge = statusKey ? STATUS_BADGE[statusKey] : undefined
              const isReplacing = replacingRowId !== null && replacingRowId === p.rowId
              return (
                <div key={p.rowId ?? p.id}>
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                    style={isReplacing ? { background: 'var(--bg-raised)', outline: '1px solid var(--brand-primary-muted)' } : undefined}>
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ background: 'var(--brand-primary)', color: 'var(--brand-primary-on)' }}>
                      {p.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{p.name}</div>
                      <div className="text-xs capitalize truncate" style={{ color: 'var(--text-subtle)' }}>
                        {p.role}{p.replacedName ? ` · took ${p.replacedName}'s seat` : ''}
                      </div>
                    </div>
                    {badge && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full shrink-0" style={{ background: badge.bg, color: badge.color }}>
                        {badge.label}
                      </span>
                    )}
                    {p.rowId && (
                      <button
                        onClick={() => { setReplacingRowId(isReplacing ? null : p.rowId); setSearch('') }}
                        title="Replace this player"
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs"
                        style={isReplacing
                          ? { background: 'var(--brand-primary)', color: 'var(--brand-primary-on)', border: '1px solid var(--brand-primary)' }
                          : { background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                        ↻
                      </button>
                    )}
                  </div>

                  {isReplacing && (
                    <div className="mx-2 mb-2 p-3 rounded-xl" style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}>
                      <div className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>Who&apos;s taking {p.name}&apos;s place?</div>
                      <input
                        autoFocus
                        className="input text-sm w-full"
                        placeholder="Search members…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                      />
                      {memberMatches.map(m => (
                        <button key={m.id} disabled={saving}
                          onClick={() => replacePlayer(p.rowId!, m.id)}
                          className="w-full flex items-center gap-2 px-2 py-2 mt-1.5 rounded-lg text-left transition-colors"
                          style={{ background: 'transparent', color: 'var(--text-primary)' }}
                          onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                            style={{ background: 'var(--brand-primary)', color: 'var(--brand-primary-on)' }}>
                            {(((m as any).nickname ?? m.full_name ?? '—') as string).slice(0, 1).toUpperCase()}
                          </div>
                          <span className="text-xs truncate">{(m as any).nickname ?? m.full_name ?? '—'}</span>
                        </button>
                      ))}
                      {search.trim().length === 1 && (
                        <div className="text-xs mt-2" style={{ color: 'var(--text-subtle)' }}>Keep typing…</div>
                      )}
                      {search.trim().length >= 2 && memberMatches.length === 0 && (
                        <div className="text-xs mt-2" style={{ color: 'var(--text-subtle)' }}>
                          {searching ? 'Searching…' : 'No members match that name.'}
                        </div>
                      )}
                      <div className="text-[11px] mt-2 leading-relaxed" style={{ color: 'var(--text-subtle)' }}>
                        The seat keeps its payment as-is — no refund is issued and the replacement isn&apos;t charged again.
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {data?.noShow?.available && data.noShow.started && (
          <div className="flex items-center justify-between gap-3 px-5 py-3" style={{ borderTop: '1px solid var(--border)' }} data-testid="no-show-row">
            {data.noShow.at ? (
              <>
                <span className="text-xs font-semibold" style={{ color: 'var(--brand-crimson)' }}>Didn&apos;t turn up. The payment was kept.</span>
                <button type="button" disabled={noShowBusy} onClick={() => void setNoShow(false)} className="text-xs font-bold shrink-0" style={{ color: 'var(--brand-primary-text)' }} data-testid="no-show-undo">Undo</button>
              </>
            ) : (
              <>
                <span className="text-xs" style={{ color: 'var(--text-subtle)' }}>Nobody came?</span>
                <button type="button" disabled={noShowBusy} onClick={() => void setNoShow(true)} className="text-xs font-bold rounded-full px-3.5 py-2 shrink-0 disabled:opacity-60"
                  style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }} data-testid="no-show-mark">Didn&apos;t turn up</button>
              </>
            )}
          </div>
        )}

        {data && data.type === 'split' && data.priceNzd != null && data.paidTotal != null && (
          <div className="flex items-center justify-between px-5 py-3" style={{ borderTop: '1px solid var(--border)' }}>
            <span className="text-xs" style={{ color: 'var(--text-subtle)' }}>Total collected</span>
            <span className="text-sm font-bold" style={{ color: data.paidTotal >= data.priceNzd ? 'var(--brand-primary-text)' : '#F59E0B' }}>
              {formatPrice(data.paidTotal, currency)} of {formatPrice(data.priceNzd, currency)}
            </span>
          </div>
        )}
    </Shell>
  )
}

// Docked, the panel is just a card in the layout. As an overlay it needs the
// fixed wrapper and a backdrop to dismiss it, which on a phone is a sheet
// anchored to the bottom where a thumb is.
function Shell({ inline, onClose, children }: { inline: boolean; onClose: () => void; children: React.ReactNode }) {
  const card = (
    <div className="relative rounded-2xl w-full overflow-hidden flex flex-col"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-float)',
        maxHeight: inline ? undefined : '85vh',
      }}>
      {children}
    </div>
  )
  if (inline) return card
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0" style={{ background: 'rgba(5,10,18,0.6)' }} onClick={onClose} aria-hidden />
      <div className="sheet-panel relative w-full sm:max-w-sm">{card}</div>
    </div>
  )
}

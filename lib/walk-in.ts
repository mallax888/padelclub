// Walk-in bookings: the front desk books a court for someone standing at the counter. Pure rules, shared by the
// sheet and the server. Someone without an account rides on the booking's note ("Walk-in: Sam Morgan · +6421…"),
// so no half-made account is ever created for them.

export const WALK_IN_LENGTHS = [60, 90, 120] as const
export const STEP_MINUTES = 30

export const walkInNote = (guest: { name: string; mobile: string } | null) => (guest ? `Walk-in: ${guest.name} · ${guest.mobile}` : 'Walk-in')

export function walkInName(note: string | null | undefined): { name: string; mobile: string } | null {
  const m = /^Walk-in: (.+) · (\+\d{8,15})$/.exec(note ?? '')
  return m ? { name: m[1], mobile: m[2] } : null
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
export const toClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

// Every start time (on the half hour, from `from` on) where a game of `minutes` fits before closing, with the courts
// free for all of it.
export function freeStarts({ courts, busy, open, close, minutes, from }: {
  courts: string[]; busy: { court_id: string; start: number; end: number }[]; open: string; close: string; minutes: number; from: number
}): { time: string; courts: string[] }[] {
  const out: { time: string; courts: string[] }[] = []
  const first = Math.max(toMin(open), Math.ceil(from / STEP_MINUTES) * STEP_MINUTES)
  for (let s = first; s + minutes <= toMin(close); s += STEP_MINUTES) {
    const free = courts.filter(c => !busy.some(b => b.court_id === c && b.start < s + minutes && b.end > s))
    if (free.length) out.push({ time: toClock(s), courts: free })
  }
  return out
}

// Booking rows for the club's screens: someone booked at the counter without an account shows by the name they gave.
export function withWalkInNames<T extends { profiles?: any; notes?: string | null }>(rows: T[]): T[] {
  return rows.map(r => {
    if (r.profiles) return r
    const guest = walkInName(r.notes)
    return guest ? { ...r, profiles: { full_name: guest.name, nickname: null } } : r
  })
}

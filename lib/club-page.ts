// What a club's public page (/c/<club>) shows: whether it is open right now, today's free start times and the
// lowest hourly price. Pure functions of their inputs (the clock is passed in) so they are tested without a browser.
import { toMinutes, fromMinutes } from '@/lib/venue-hours'

export type PageCourt = { id: string; name: string; price_per_hour?: number | null }
export type PageBooking = { court_id: string; start_time: string; end_time?: string | null; duration_minutes?: number | null }
export type FreeStart = { time: string; courts: string[] }

// The date (YYYY-MM-DD) and minutes past midnight at the club right now.
export function clubNow(timeZone: string, now: Date = new Date()): { date: string; minutes: number } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(p => [p.type, p.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute) }
}

const lengthOf = (b: PageBooking): number => {
  if (b.duration_minutes && b.duration_minutes > 0) return b.duration_minutes
  if (b.end_time) return Math.max(30, toMinutes(b.end_time) - toMinutes(b.start_time))
  return 60
}

// Start times still to come today where at least one court is free for `lengthMinutes`, in order, with the courts
// that are free. Times are on the half hour, the whole game must finish by closing, and a time that has started
// (or starts within the next few minutes) is left out so nobody taps a time that is already gone.
export function freeStartsToday(opts: {
  courts: PageCourt[]; bookings: PageBooking[]; open: string; close: string; nowMinutes: number
  lengthMinutes?: number; limit?: number; leadMinutes?: number
}): FreeStart[] {
  const { courts, bookings, open, close, nowMinutes } = opts
  const length = opts.lengthMinutes ?? 60, limit = opts.limit ?? 5, lead = opts.leadMinutes ?? 10
  if (courts.length === 0) return []
  const busy = new Map<string, Set<number>>(courts.map(c => [c.id, new Set<number>()]))
  for (const b of bookings) {
    const set = busy.get(b.court_id); if (!set) continue
    const start = toMinutes(b.start_time)
    for (let m = 0; m < lengthOf(b); m += 30) set.add(start + m)
  }
  const out: FreeStart[] = []
  const first = Math.ceil(toMinutes(open) / 30) * 30, last = toMinutes(close) - length
  for (let t = first; t <= last && out.length < limit; t += 30) {
    if (t <= nowMinutes + lead) continue
    const free = courts.filter(c => { const s = busy.get(c.id)!; for (let m = 0; m < length; m += 30) if (s.has(t + m)) return false; return true })
    if (free.length) out.push({ time: fromMinutes(t), courts: free.map(c => c.name) })
  }
  return out
}

// The small line under a free time: which court, or how many.
export function courtsLabel(free: string[], total: number): string {
  if (free.length === 1) return free[0]
  if (total > 1 && free.length === total) return total === 2 ? 'Both courts' : 'Any court'
  return `${free.length} courts`
}

// "6 am", "9:30 pm".
export const shortClock = (hhmm: string): string => {
  const h = parseInt(hhmm.slice(0, 2), 10), m = hhmm.slice(3, 5)
  return `${h % 12 || 12}${m === '00' ? '' : ':' + m} ${h < 12 ? 'am' : 'pm'}`
}

// Open right now, opening later today, or closed for the day.
export function openState(hours: { open: string; close: string } | null, nowMinutes: number): { open: boolean; line: string } {
  if (!hours) return { open: false, line: 'Closed today' }
  const o = toMinutes(hours.open), c = toMinutes(hours.close)
  if (nowMinutes < o) return { open: false, line: `Opens at ${shortClock(hours.open)}` }
  if (nowMinutes >= c) return { open: false, line: 'Closed for today' }
  return { open: true, line: `Open now · until ${shortClock(hours.close)}` }
}

// The lowest hourly price across the club's courts, or null when no court has one.
export function priceFrom(courts: PageCourt[]): number | null {
  const prices = courts.map(c => Number(c.price_per_hour)).filter(p => Number.isFinite(p) && p > 0)
  return prices.length ? Math.min(...prices) : null
}

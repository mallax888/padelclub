// Price tests: a price change an owner tries from Suggestions (see lib/insights.ts and database change 050).
// Shared by the booking screen and the server's price check (lib/pricing.ts), so both always agree. No imports.

export type PriceTest = {
  id: string; venue_slug: string; kind: 'quiet' | 'full' | 'court'; title: string; court_id: string | null
  days: number[] | null; start_time: string | null; end_time: string | null; change_per_hour: number
  status: 'trying' | 'kept' | 'stopped'; starts_on: string; ends_on: string | null; created_at?: string | null
}

const toMin = (t: string) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10)
export const dowOf = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay() // 0 = Sunday

// Does a test cover a game on this court, date and start time? Only the dates matter for whether it is running:
// a trial runs starts_on to ends_on, a kept one has no end, and stopping one sets its end to the day before.
export function testCovers(t: Pick<PriceTest, 'court_id' | 'days' | 'start_time' | 'end_time' | 'starts_on' | 'ends_on'>, courtId: string, date: string, startMin: number): boolean {
  if (date < t.starts_on || (t.ends_on && date > t.ends_on)) return false
  if (t.court_id && t.court_id !== courtId) return false
  if (t.days && t.days.length && !t.days.includes(dowOf(date))) return false
  if (t.start_time && startMin < toMin(t.start_time)) return false
  if (t.end_time && startMin >= toMin(t.end_time)) return false
  return true
}

// The change a club's price tests make to the hourly price of a game (dollars, + or -).
export function testChangePerHour(tests: PriceTest[] | null | undefined, courtId: string, date: string, time: string): number {
  if (!tests || tests.length === 0 || !date || !time) return 0
  const m = toMin(time)
  return tests.reduce((sum, t) => sum + (testCovers(t, courtId, date, m) ? t.change_per_hour : 0), 0)
}

// The hourly price with any tests applied, never below half the normal price.
export const applyTestChange = (base: number, change: number) => (change ? Math.max(Math.round(base / 2), base + change) : base)

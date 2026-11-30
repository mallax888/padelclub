// What a player's page works out from their games and bookings: their last results, win rate and when and where
// they usually play. Pure functions (today is passed in) so they are tested without a database.

export type PageMatch = {
  winner_team: number | null
  team1_player1?: { id: string } | null; team1_player2?: { id: string } | null
  team2_player1?: { id: string } | null; team2_player2?: { id: string } | null
}
export type PageBooking = { date: string; start_time: string; court_name?: string | null }

export function onTeam1(m: PageMatch, playerId: string): boolean {
  return [m.team1_player1?.id, m.team1_player2?.id].includes(playerId)
}
export function wonMatch(m: PageMatch, playerId: string): boolean | null {
  if (m.winner_team !== 1 && m.winner_team !== 2) return null
  return onTeam1(m, playerId) ? m.winner_team === 1 : m.winner_team === 2
}

// The last few results, newest first, as 'W' or 'L' (games with no winner are left out). Matches come in newest first.
export function lastResults(matches: PageMatch[], playerId: string, n = 5): ('W' | 'L')[] {
  const out: ('W' | 'L')[] = []
  for (const m of matches) { const w = wonMatch(m, playerId); if (w !== null) out.push(w ? 'W' : 'L'); if (out.length === n) break }
  return out
}

export const winRate = (wins: number, losses: number): number => (wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0)

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const partOf = (t: string) => { const h = parseInt(t.slice(0, 2), 10); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening' }
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000)

function topOf<T extends string>(items: T[]): { key: T; count: number } | null {
  const counts = new Map<T, number>()
  for (const x of items) counts.set(x, (counts.get(x) ?? 0) + 1)
  let best: { key: T; count: number } | null = null
  counts.forEach((count, key) => { if (!best || count > best.count) best = { key, count } })
  return best
}

// When and where they usually play, from their bookings in the last `days` days (up to today). Something is only
// called "usual" when there are at least 3 bookings and it covers at least 2 of them and 40% or more.
export function usualPattern(bookings: PageBooking[], today: string, days = 90): { when: string | null; court: string | null; count: number } {
  const recent = bookings.filter(b => { const d = daysBetween(b.date, today); return d >= 0 && d <= days })
  if (recent.length < 3) return { when: null, court: null, count: recent.length }
  const strong = (c: { count: number } | null) => !!c && c.count >= 2 && c.count / recent.length >= 0.4
  const day = topOf(recent.map(b => DAYS[new Date(`${b.date}T12:00:00Z`).getUTCDay()]))
  const part = topOf(recent.map(b => partOf(b.start_time)))
  const court = topOf(recent.map(b => b.court_name).filter((x): x is string => !!x))
  const d = strong(day) ? day!.key : null, p = strong(part) ? part!.key : null
  const when = d && p ? `${d} ${p}s` : d ? `${d}s` : p ? `${p[0].toUpperCase()}${p.slice(1)}s` : null
  return { when, court: strong(court) ? court!.key : null, count: recent.length }
}

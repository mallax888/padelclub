// Which club a club page opens on. One rule for every page (Today, Board, Bookings, Analytics, Reports, Courts,
// Players, Club settings, Monthly report, Suggestions), so moving between them never jumps to another club:
//   the club asked for in the link, else the one club they run, else the club last picked on any page,
//   else their own club, else the first club that is live, else the first in the list.
// Client-safe: the club picker remembers the pick; the pages read it on the server.

export const ADMIN_CLUB_COOKIE = 'pm_admin_club'

export function chooseClub(slugs: string[], o: { wanted?: string | null; managed?: string | null; remembered?: string | null; home?: string | null; live?: string[] | null }): string {
  const has = (s: string | null | undefined): s is string => !!s && slugs.includes(s)
  if (has(o.wanted)) return o.wanted
  if (has(o.managed)) return o.managed
  if (has(o.remembered)) return o.remembered
  if (has(o.home)) return o.home
  return slugs.find(s => o.live?.includes(s)) ?? slugs[0]
}

export function rememberAdminClub(slug: string) {
  if (typeof document === 'undefined') return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${ADMIN_CLUB_COOKIE}=${encodeURIComponent(slug)}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${secure}`
}

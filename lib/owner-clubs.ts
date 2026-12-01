// Server-only: the clubs an owner looks after that have courts, and which one a page should open on.
import { redirect } from 'next/navigation'
import { loadTeamCaller } from '@/lib/team-server'
import { covers } from '@/lib/team'
import { VENUES } from '@/lib/venues'
import { isManagerRole, isOwnerRole } from '@/lib/view-mode'

export async function ownerClubs(admin: any, wanted?: string): Promise<{ callerId: string; clubs: { slug: string; name: string }[]; slug: string }> {
  const caller = await loadTeamCaller()
  if (!caller || !isManagerRole(caller.role)) redirect('/')
  // Money and prices are an owner's: front desk is sent back to Today.
  if (!isOwnerRole(caller.role)) redirect('/admin/today')
  const { data } = await admin.from('courts').select('venue_slug').eq('is_active', true)
  const withCourts = new Set(((data ?? []) as any[]).map(c => c.venue_slug as string))
  const clubs = VENUES.filter(v => withCourts.has(v.slug) && covers(caller.reach, { kind: 'club', venueSlug: v.slug })).map(v => ({ slug: v.slug, name: v.name }))
  if (clubs.length === 0) redirect('/admin/today')
  const slug = clubs.some(c => c.slug === wanted) ? wanted!
    : clubs.some(c => c.slug === caller.reach.venueSlug) ? caller.reach.venueSlug!
    : clubs.some(c => c.slug === caller.homeVenueSlug) ? caller.homeVenueSlug!
    : clubs[0].slug
  return { callerId: caller.id, clubs, slug }
}

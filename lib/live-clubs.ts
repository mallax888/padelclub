// Which clubs players can find and book: the ones switched on in Clubs and fees (venue_settings.is_live). Server only.
// Before the database update that adds the switch (048) is run, every club in the app's list counts as live, as before.
import { createAdminClient } from '@/lib/supabase-admin'
import { VENUES } from '@/lib/venues'

export async function liveClubSlugs(): Promise<string[]> {
  const { data, error } = await (createAdminClient() as any).from('venue_settings').select('venue_slug').eq('is_live', true)
  if (error) return VENUES.filter(v => v.isLive).map(v => v.slug)
  const on = new Set(((data ?? []) as any[]).map(r => r.venue_slug as string))
  return VENUES.filter(v => on.has(v.slug)).map(v => v.slug)
}

export async function isClubLive(slug: string | null | undefined): Promise<boolean> {
  return !!slug && (await liveClubSlugs()).includes(slug)
}

// Switch a club on or off for players. Only the club's row in venue_settings changes; a new row keeps the usual
// defaults (open for booking). Returns false when the switch can't be saved (048 not run yet).
export async function setClubLive(admin: any, slug: string, live: boolean): Promise<boolean> {
  const { data: row } = await admin.from('venue_settings').select('venue_slug').eq('venue_slug', slug).maybeSingle()
  const { error } = row
    ? await admin.from('venue_settings').update({ is_live: live, updated_at: new Date().toISOString() }).eq('venue_slug', slug)
    : await admin.from('venue_settings').insert({ venue_slug: slug, is_live: live })
  return !error
}

import { NextResponse } from 'next/server'
import { loadTeamCaller } from '@/lib/team-server'
import { isPlatformAdmin } from '@/lib/club-access'
import { createAdminClient } from '@/lib/supabase-admin'
import { VENUES } from '@/lib/venues'
import { setClubLive } from '@/lib/live-clubs'

// Switch a club on or off for players (Clubs and fees). The platform admin only.
export async function POST(request: Request) {
  const caller = await loadTeamCaller()
  if (!caller) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!isPlatformAdmin(caller)) return NextResponse.json({ error: 'Only the platform admin can switch clubs on or off.' }, { status: 403 })
  const b = await request.json().catch(() => null)
  if (typeof b?.venueSlug !== 'string' || !VENUES.some(v => v.slug === b.venueSlug) || typeof b?.live !== 'boolean') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const ok = await setClubLive(createAdminClient() as any, b.venueSlug, b.live)
  if (!ok) return NextResponse.json({ error: 'Clubs can be switched on once the database update 048 has been run.' }, { status: 409 })
  return NextResponse.json({ ok: true, live: b.live })
}

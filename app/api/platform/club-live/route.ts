import { NextResponse } from 'next/server'
import { loadTeamCaller } from '@/lib/team-server'
import { isPlatformAdmin } from '@/lib/club-access'
import { createAdminClient } from '@/lib/supabase-admin'
import { VENUES } from '@/lib/venues'
import { clubStates, setClubState, type ClubState } from '@/lib/live-clubs'
import { tellClubWaitlist } from '@/lib/club-waitlist'

// Set a club to off, coming soon or live (Clubs and fees). The platform admin only. Going live tells everyone who
// asked to hear about it.
export async function POST(request: Request) {
  const caller = await loadTeamCaller()
  if (!caller) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!isPlatformAdmin(caller)) return NextResponse.json({ error: 'Only the platform admin can switch clubs on or off.' }, { status: 403 })
  const b = await request.json().catch(() => null)
  const state: ClubState | null = ['off', 'soon', 'live'].includes(b?.state) ? b.state : typeof b?.live === 'boolean' ? (b.live ? 'live' : 'off') : null
  if (typeof b?.venueSlug !== 'string' || !VENUES.some(v => v.slug === b.venueSlug) || !state) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const admin = createAdminClient() as any
  const before = (await clubStates())[b.venueSlug]
  const ok = await setClubState(admin, b.venueSlug, state)
  if (!ok) return NextResponse.json({ error: state === 'soon' ? 'Coming soon needs the database update 049.' : 'Clubs can be switched on once the database update 048 has been run.' }, { status: 409 })
  const told = state === 'live' && before !== 'live' ? await tellClubWaitlist(admin, b.venueSlug, process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin) : 0
  return NextResponse.json({ ok: true, state, told })
}

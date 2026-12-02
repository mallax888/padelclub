// Server-only: what the "Getting started" card on Today needs to know about a club, read with the service client
// (the team list and other people's rows are not readable from an ordinary session). Only yes/no answers leave here.
import type { StartFacts } from '@/lib/getting-started'
import type { VenueSettingsMap } from '@/lib/venue-settings'

export type StartState = { facts: StartFacts; hiddenByMe: boolean; ready: boolean }

export async function loadGettingStarted(admin: any, slug: string, userId: string, settings: VenueSettingsMap): Promise<StartState> {
  const [staff, invites, booking, rows] = await Promise.all([
    admin.from('profiles').select('id').eq('role', 'staff').eq('managed_venue_slug', slug).limit(1),
    admin.from('team_invites').select('id').eq('managed_venue_slug', slug).is('cancelled_at', null).limit(1),
    admin.from('bookings').select('id, courts!inner(venue_slug)').eq('courts.venue_slug', slug).neq('status', 'blocked').limit(1),
    admin.from('getting_started').select('user_id, desk_sheet_at, hidden_at').eq('venue_slug', slug),
  ])
  const mine = ((rows.data ?? []) as any[]).find(r => r.user_id === userId)
  return {
    facts: {
      hoursSet: !!settings[slug]?.hours,
      team: (staff.data ?? []).length > 0 || (invites.data ?? []).length > 0,
      deskSheet: ((rows.data ?? []) as any[]).some(r => r.desk_sheet_at),
      firstBooking: (booking.data ?? []).length > 0,
    },
    hiddenByMe: !!mine?.hidden_at,
    ready: !rows.error,
  }
}

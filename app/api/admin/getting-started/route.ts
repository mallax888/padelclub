import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { loadTeamCaller } from '@/lib/team-server'
import { covers } from '@/lib/team'
import { isManagerRole } from '@/lib/view-mode'
import { VENUES } from '@/lib/venues'

// The "Getting started" card: "hide" hides it for the person asking; "desk-sheet" records that they opened the desk guide.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const caller = await loadTeamCaller()
  if (!caller) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!isManagerRole(caller.role)) return NextResponse.json({ error: 'Only a club team can do that.' }, { status: 403 })
  const slug = body?.venueSlug
  if (typeof slug !== 'string' || !VENUES.some(v => v.slug === slug)) return NextResponse.json({ error: 'Unknown club.' }, { status: 400 })
  if (!covers(caller.reach, { kind: 'club', venueSlug: slug })) return NextResponse.json({ error: 'That club is outside your reach.' }, { status: 403 })
  const field = body?.action === 'hide' ? 'hidden_at' : body?.action === 'desk-sheet' ? 'desk_sheet_at' : null
  if (!field) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const { error } = await (createAdminClient() as any).from('getting_started')
    .upsert({ venue_slug: slug, user_id: caller.id, [field]: new Date().toISOString() }, { onConflict: 'venue_slug,user_id' })
  if (error) return NextResponse.json({ error: "This isn't switched on yet. Run the 051 database change first." }, { status: 503 })
  return NextResponse.json({ ok: true })
}

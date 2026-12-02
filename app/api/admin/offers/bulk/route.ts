import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { ownerForClub } from '@/lib/owner-route'
import { createOffers } from '@/lib/offers'

// "Fill all five": several offers at one club in one go, with one message to players listing every time. Owners only.
export async function POST(request: Request) {
  const b = await request.json().catch(() => ({}))
  const who = await ownerForClub(b?.venueSlug)
  if ('error' in who) return who.error
  const windows = Array.isArray(b?.windows) ? b.windows.filter((w: any) => typeof w?.date === 'string' && typeof w?.startTime === 'string' && typeof w?.endTime === 'string')
    .map((w: any) => ({ date: w.date, startTime: w.startTime.slice(0, 5), endTime: w.endTime.slice(0, 5) })) : []
  if (windows.length === 0 || !Number.isInteger(b?.percent)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const audience = b.audience === 'home_club' ? 'home_club' : 'past_players'
  const r = await createOffers(createAdminClient(), { venueSlug: who.slug, windows, percent: b.percent, audience, createdBy: who.callerId })
  if (r.made.length === 0) return NextResponse.json({ error: r.skipped[0]?.reason ?? 'Could not send those offers.', skipped: r.skipped }, { status: 400 })
  return NextResponse.json({ ok: true, ...r })
}

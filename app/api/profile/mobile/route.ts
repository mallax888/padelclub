import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { countryForSlug, mobileExample, normalizeMobile } from '@/lib/phone'

// A player saves their own mobile, and whether they want texts about specials. Players can't write these columns
// themselves (other players must never read them), so it goes through here.
export async function POST(request: Request) {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  const admin = createAdminClient() as any
  const { data: me } = await admin.from('profiles').select('home_venue_slug').eq('id', session.user.id).single()
  const country = countryForSlug(typeof body?.venueSlug === 'string' ? body.venueSlug : me?.home_venue_slug)
  const mobile = normalizeMobile(body?.mobile, country)
  if (!mobile) return NextResponse.json({ error: `That doesn't look like a mobile number. Try it like ${mobileExample(country)}.` }, { status: 400 })
  const offers = body?.offers === true
  const { error } = await admin.from('profiles').update({ phone: mobile, sms_offers: offers, sms_offers_at: offers ? new Date().toISOString() : null }).eq('id', session.user.id)
  if (error) {
    // Before the 052 database change there is nowhere to record a yes to specials: keep the number, and no yes.
    const { error: again } = await admin.from('profiles').update({ phone: mobile }).eq('id', session.user.id)
    if (again) return NextResponse.json({ error: 'Could not save your number. Please try again.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, mobile })
}

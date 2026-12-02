import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { loadTeamCaller } from '@/lib/team-server'
import { covers } from '@/lib/team'
import { isManagerRole, isOwnerRole } from '@/lib/view-mode'
import { VENUES } from '@/lib/venues'
import { venueClock, addDaysStr } from '@/lib/today'
import { loadVenueSettings, weekFor, isOpenForBooking } from '@/lib/venue-settings'
import { dayHours } from '@/lib/venue-hours'
import { loadClubPlayers } from '@/lib/club-players-server'
import { countryForSlug, localMobile, maskedMobile, mobileExample, normalizeMobile } from '@/lib/phone'
import { freeStarts, toClock, walkInNote, WALK_IN_LENGTHS } from '@/lib/walk-in'
import { verifyAndCorrectBookingPrice } from '@/lib/booking-price'
import { createCheckout, paymentTarget } from '@/lib/club-payments'
import { currencyForVenueSlug, formatPrice } from '@/lib/currency'
import { getAppUrl } from '@/lib/env'

// Walk-in bookings from the front desk (owners and front desk, for clubs in their reach).
//   GET ?venueSlug&date      what can be booked: courts, busy times, opening hours, the club's players
//   GET ?booking=<id>        has the walk-in paid yet (the Scan to pay screen asks every few seconds)
//   POST                     book it: paid by scanning a code on the desk's screen, or at the counter
//   PATCH                    owners: allow "Paid at the counter"
// The desk never sees a price, except for a counter payment the owner has allowed.

const mins = (t: string) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5))

async function caller(slug: unknown) {
  const who = await loadTeamCaller()
  if (!who) return { error: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) }
  if (!isManagerRole(who.role)) return { error: NextResponse.json({ error: 'Only a club team can do that.' }, { status: 403 }) }
  if (typeof slug !== 'string' || !VENUES.some(v => v.slug === slug)) return { error: NextResponse.json({ error: 'Unknown club.' }, { status: 400 }) }
  if (!covers(who.reach, { kind: 'club', venueSlug: slug })) return { error: NextResponse.json({ error: 'That club is outside your reach.' }, { status: 403 }) }
  return { who, slug }
}

async function counterAllowed(admin: any, slug: string) {
  const { data, error } = await admin.from('venue_settings').select('walkin_counter').eq('venue_slug', slug).maybeSingle()
  return !error && !!data?.walkin_counter
}

async function dayPlan(admin: any, slug: string, date: string, nowMs: number) {
  const clock = venueClock(slug, nowMs)
  const [{ data: courts }, settings] = await Promise.all([
    admin.from('courts').select('id, name').eq('venue_slug', slug).eq('is_active', true).order('name'),
    loadVenueSettings(admin),
  ])
  const ids = ((courts ?? []) as any[]).map(c => c.id)
  const { data: rows } = ids.length
    ? await admin.from('bookings').select('court_id, start_time, end_time, status').in('court_id', ids).eq('date', date).neq('status', 'cancelled')
    : { data: [] }
  const hours = dayHours(weekFor(settings, slug), date)
  return {
    open: isOpenForBooking(settings, slug),
    courts: ((courts ?? []) as any[]).map(c => ({ id: c.id as string, name: c.name as string })),
    busy: ((rows ?? []) as any[]).map(b => ({ court_id: b.court_id as string, start: mins(b.start_time), end: mins(b.end_time) })),
    hours: hours ? { open: hours.open, close: hours.close } : null,
    from: date === clock.date ? clock.minutes : 0,
    today: clock.date,
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const admin = createAdminClient() as any
  const bookingId = url.searchParams.get('booking')
  if (bookingId) {
    const { data: b } = await admin.from('bookings').select('id, status, stripe_payment_id, payment_method, courts!inner(venue_slug)').eq('id', bookingId).maybeSingle()
    if (!b) return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    const c = await caller(b.courts?.venue_slug)
    if ('error' in c) return c.error
    return NextResponse.json({ paid: !!b.stripe_payment_id || b.payment_method === 'counter', released: b.status === 'cancelled' })
  }
  const c = await caller(url.searchParams.get('venueSlug'))
  if ('error' in c) return c.error
  const nowMs = Date.now()
  const today = venueClock(c.slug, nowMs).date
  const want = url.searchParams.get('date')
  const date = want === 'tomorrow' || want === addDaysStr(today, 1) ? addDaysStr(today, 1) : today
  const plan = await dayPlan(admin, c.slug, date, nowMs)
  // The club's players, for "who is playing": the ones who have played or signed up here, with their mobile so the desk
  // can find them by number.
  const club = await loadClubPlayers(admin, c.slug, nowMs).catch(() => ({ players: [] as any[] }))
  const ids = club.players.map((p: any) => p.id)
  const phones = new Map<string, string>()
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin.from('profiles').select('id, phone').in('id', ids.slice(i, i + 200))
    for (const r of (data ?? []) as any[]) if (r.phone) phones.set(r.id, r.phone)
  }
  const players = club.players.map((p: any) => ({
    id: p.id as string, name: p.name as string, games: p.games as number,
    masked: maskedMobile(phones.get(p.id)), digits: localMobile(phones.get(p.id)).replace(/\D/g, ''),
  }))
  return NextResponse.json({
    date, today, tomorrow: addDaysStr(today, 1), ...plan, players,
    counter: await counterAllowed(admin, c.slug), example: mobileExample(countryForSlug(c.slug)),
  })
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const c = await caller(body?.venueSlug)
  if ('error' in c) return c.error
  const admin = createAdminClient() as any
  const nowMs = Date.now()
  const today = venueClock(c.slug, nowMs).date
  const date = body?.date === addDaysStr(today, 1) ? body.date : body?.date === today ? today : null
  const minutes = Number(body?.minutes)
  const time = typeof body?.time === 'string' && /^\d\d:\d\d$/.test(body.time) ? body.time : null
  const pay = body?.pay === 'counter' ? 'counter' : body?.pay === 'scan' ? 'scan' : null
  if (!date || !time || !pay || !(WALK_IN_LENGTHS as readonly number[]).includes(minutes)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  // Who: one of the club's players, or someone new with just a name and a mobile.
  let userId: string | null = null
  let guest: { name: string; mobile: string } | null = null
  let who = ''
  if (typeof body?.playerId === 'string') {
    const { data: p } = await admin.from('profiles').select('id, role, full_name, nickname').eq('id', body.playerId).maybeSingle()
    if (!p || p.role !== 'member') return NextResponse.json({ error: 'That player was not found.' }, { status: 400 })
    userId = p.id; who = (p.nickname ?? p.full_name ?? 'them').split(' ')[0]
  } else {
    const name = typeof body?.guest?.name === 'string' ? body.guest.name.trim().replace(/\s+/g, ' ') : ''
    const mobile = normalizeMobile(body?.guest?.mobile, countryForSlug(c.slug))
    if (name.length < 2 || name.length > 60) return NextResponse.json({ error: 'Add their name.' }, { status: 400 })
    if (!mobile) return NextResponse.json({ error: `That doesn't look like a mobile number. Try it like ${mobileExample(countryForSlug(c.slug))}.` }, { status: 400 })
    guest = { name, mobile }; who = name.split(' ')[0]
  }
  if (pay === 'counter' && !(await counterAllowed(admin, c.slug))) return NextResponse.json({ error: 'Paying at the counter is switched off for this club.' }, { status: 403 })

  // The court: still free for the whole game, inside opening hours, not already started.
  const plan = await dayPlan(admin, c.slug, date, nowMs)
  if (!plan.open) return NextResponse.json({ error: 'Booking is switched off for this club.' }, { status: 409 })
  if (!plan.hours) return NextResponse.json({ error: 'The club is closed that day.' }, { status: 409 })
  const slot = freeStarts({ courts: plan.courts.map(x => x.id), busy: plan.busy, open: plan.hours.open, close: plan.hours.close, minutes, from: plan.from }).find(s => s.time === time)
  const courtId = body?.courtId && body.courtId !== 'any' ? String(body.courtId) : slot?.courts[0]
  if (!slot || !courtId || !slot.courts.includes(courtId)) return NextResponse.json({ error: 'That court has just been taken. Pick another time or court.' }, { status: 409 })

  const { data: made, error } = await admin.from('bookings').insert({
    user_id: userId, court_id: courtId, date, start_time: `${time}:00`, end_time: `${toClock(mins(time) + minutes)}:00`, duration_minutes: minutes,
    status: 'confirmed', price_nzd: 0, payment_method: pay === 'counter' ? 'counter' : 'card', notes: walkInNote(guest),
  }).select('id').single()
  if (error || !made) {
    if (error?.code === '23505' || error?.code === '23P01') return NextResponse.json({ error: 'That court has just been taken. Pick another time or court.' }, { status: 409 })
    if (error?.code === '23514') return NextResponse.json({ error: 'Paying at the counter needs the 052 database change first.' }, { status: 503 })
    return NextResponse.json({ error: 'Could not make the booking. Please try again.' }, { status: 500 })
  }
  // The club's real price for that court and time (and the player's plan discount), worked out by the server.
  const verified = await verifyAndCorrectBookingPrice(admin, made.id)
  const price = verified?.verifiedPrice ?? 0
  const court = plan.courts.find(x => x.id === courtId)?.name ?? 'Court'

  if (pay === 'counter') {
    return NextResponse.json({ id: made.id, court, who, charge: formatPrice(price, currencyForVenueSlug(c.slug)) })
  }
  try {
    const cents = Math.round(price * 100)
    const appUrl = getAppUrl(request)
    const session = await createCheckout({
      payment_method_types: ['card'],
      line_items: [{ price_data: { currency: currencyForVenueSlug(c.slug), product_data: { name: `${court} — ${date}`, description: `${time} · ${minutes} min` }, unit_amount: cents }, quantity: 1 }],
      mode: 'payment',
      success_url: `${appUrl}/c/${c.slug}/paid`,
      cancel_url: `${appUrl}/c/${c.slug}/paid?cancelled=1`,
      metadata: { bookingId: made.id, userId: userId ?? '', splitCount: '1' },
    }, await paymentTarget(admin, c.slug, cents))
    return NextResponse.json({ id: made.id, court, who, payUrl: session.url })
  } catch (err) {
    // No way to pay: let the court go again rather than hold it for nobody.
    await admin.from('bookings').update({ status: 'cancelled' }).eq('id', made.id)
    console.error('Walk-in checkout failed', err)
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 502 })
  }
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => ({}))
  const c = await caller(body?.venueSlug)
  if ('error' in c) return c.error
  if (!isOwnerRole(c.who.role)) return NextResponse.json({ error: 'Only an owner can change that.' }, { status: 403 })
  const { error } = await (createAdminClient() as any).from('venue_settings').upsert({ venue_slug: c.slug, walkin_counter: body?.counter === true }, { onConflict: 'venue_slug' })
  if (error) return NextResponse.json({ error: "This isn't switched on yet. Run the 052 database change first." }, { status: 503 })
  return NextResponse.json({ ok: true })
}

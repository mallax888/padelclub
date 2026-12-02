// Walk-ins, mobile numbers and Google sign-in.
// - Google: the button is on log in and sign-up, and sends the player to Google with the way back (and where they were going).
// - Mobiles: a new player gives one in the welcome steps (specials only if ticked); an existing player is asked on Home.
// - Walk-ins: the front desk books a court for someone at the counter, for a club player or someone new; they pay by
//   scanning a code on the desk's screen and the desk sees it go green; the desk never sees a price, unless the owner
//   allows payment at the counter; nobody outside the club team can use it.
import { chromium, open, visit, ok, done, PEOPLE, BASE } from './kit.mjs'
import { execFileSync } from 'node:child_process'
const sql = q => execFileSync('psql', ['-h', '/tmp', '-p', '5434', '-U', 'postgres', '-d', 'padel', '-At', '-c', q]).toString().trim()
const waitFor = async (fn, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 400)) } return fn() }
const CLUB = 'auckland-takapuna'
const NEW = { id: 'a0000000-0000-0000-0000-0000000000b1', email: 'newbie@test.nz' }, OLD = { id: 'a0000000-0000-0000-0000-0000000000b2', email: 'oldie@test.nz' }
const clean = () => sql(`delete from bookings where notes like 'Walk-in%'; update venue_settings set walkin_counter = false where venue_slug = '${CLUB}'; delete from auth.users where id in ('${NEW.id}', '${OLD.id}')`)
clean()
sql(`insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values
  ('${NEW.id}', '${NEW.email}', 'pw12345678', '{"full_name":"Nova Newbie"}'), ('${OLD.id}', '${OLD.email}', 'pw12345678', '{"full_name":"Olly Oldie"}');
  update profiles set email = '${OLD.email}', onboarding_completed = true, home_venue_slug = '${CLUB}', phone = null where id = '${OLD.id}';
  update profiles set email = '${NEW.email}' where id = '${NEW.id}'`)
const login = async (b, email) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage()
  await page.goto(`${BASE}/auth/login`); await page.fill('#login-email', email); await page.fill('input[type=password]', 'pw12345678')
  await page.click('button[type=submit]'); await page.waitForURL(u => !u.pathname.startsWith('/auth'), { timeout: 30000 })
  return page
}
const phone = id => sql(`select coalesce(phone, '') || '|' || sms_offers from profiles where id = '${id}'`)

const b = await chromium.launch()
try {
  // ── Google ──
  const anon = await open(b, null, { viewport: { width: 390, height: 844 } }); const ap = anon.page
  await visit(ap, '/auth/login?next=%2Fbook')
  ok('Log in: Continue with Google', await ap.locator('[data-testid=google-button]').count() === 1 && /terms/.test(await ap.locator('[data-testid=google-signin]').textContent() ?? ''))
  const [req] = await Promise.all([ap.waitForRequest(r => r.url().includes('/auth/v1/authorize'), { timeout: 10000 }).catch(() => null), ap.click('[data-testid=google-button]')])
  const u = req ? new URL(req.url()) : null
  ok('Google: off to Google, with the way back and where they were going', u?.searchParams.get('provider') === 'google' && /\/auth\/callback\?next=%2Fbook$/.test(u?.searchParams.get('redirect_to') ?? ''), req?.url())
  await visit(ap, '/auth/signup')
  ok('Sign-up: Continue with Google too, above the email form', await ap.locator('[data-testid=google-button]').count() === 1)

  // ── Mobiles ──
  const np = await login(b, NEW.email)
  await visit(np, '/onboarding')
  await np.fill('input[placeholder=Nickname]', 'Nova'); await np.click('[data-testid=onboarding-next]')
  await np.getByText('Intermediate').first().click(); await np.click('[data-testid=onboarding-next]')
  await np.getByText('Pacific Padel Takapuna').first().click(); await np.click('[data-testid=onboarding-next]')
  ok('Welcome steps: the last one asks for a mobile', await np.locator('[data-testid=onboarding-mobile]').count() === 1)
  await np.fill('[data-testid=onboarding-mobile]', '09 123 4567')
  ok('A landline is not accepted', await np.locator('[data-testid=onboarding-next]').isDisabled() && /doesn.t look like a mobile/.test(await np.locator('body').innerText()))
  ok('Specials: unticked to start with', !(await np.isChecked('[data-testid=onboarding-offers]')))
  await np.fill('[data-testid=onboarding-mobile]', '021 555 7788'); await np.click('[data-testid=onboarding-next]')
  await np.waitForURL(u => !u.pathname.startsWith('/onboarding'), { timeout: 20000 }).catch(() => {})
  ok('Saved as +64, and no yes to specials', phone(NEW.id) === '+64215557788|false', phone(NEW.id))
  ok('Welcome finished', sql(`select onboarding_completed from profiles where id = '${NEW.id}'`) === 't')

  const op = await login(b, OLD.email)
  await visit(op, '/home')
  ok('Home: a player with no mobile is asked for one', await op.locator('[data-testid=add-mobile]').count() === 1)
  await op.fill('[data-testid=add-mobile-input]', '022 444 5566'); await op.check('[data-testid=add-mobile-offers]'); await op.click('[data-testid=add-mobile-save]')
  await waitFor(() => phone(OLD.id).startsWith('+64'))
  ok('Saved, with a yes to specials (and when)', phone(OLD.id) === '+64224445566|true' && sql(`select sms_offers_at is not null from profiles where id = '${OLD.id}'`) === 't', phone(OLD.id))
  await visit(op, '/home')
  ok('…and the card goes', await op.locator('[data-testid=add-mobile]').count() === 0)
  ok('Players with a mobile are never asked', await (async () => { const a = await open(b, 'alice'); await visit(a.page, '/home'); return (await a.page.locator('[data-testid=add-mobile]').count()) === 0 })())

  // ── Walk-ins: a club player, paid by scanning the desk's screen ──
  const d = await open(b, 'desk', { viewport: { width: 390, height: 844 } }); const dp = d.page
  await visit(dp, `/admin/today?venue=${CLUB}`)
  await dp.click('[data-testid=walk-in-open]')
  await dp.waitForSelector('[data-testid=walk-in-sheet]')
  await dp.click('[data-testid=walk-in-tomorrow]'); await dp.waitForSelector('[data-testid=walk-in-time]')
  await dp.click('[data-testid=walk-in-len-60]')
  await dp.locator('[data-testid=walk-in-time]').first().click()
  await dp.fill('[data-testid=walk-in-search]', 'Alice')
  await dp.locator('[data-testid=walk-in-player]', { hasText: 'Alice' }).first().click()
  ok('Front desk: no "Paid at the counter" until the owner allows it', await dp.locator('[data-testid=walk-in-pay-counter]').count() === 0)
  ok('Front desk: the sheet shows no price', !/\$\d/.test(await dp.locator('[data-testid=walk-in-sheet]').innerText()))
  const [resp] = await Promise.all([dp.waitForResponse(r => r.url().includes('/api/admin/walk-in') && r.request().method() === 'POST'), dp.click('[data-testid=sheet-action]')])
  const made = await resp.json()
  await dp.waitForSelector('[data-testid=walk-in-qr] svg', { timeout: 8000 }).catch(() => {})
  ok('Booked: the Scan to pay code shows, waiting', await dp.locator('[data-testid=walk-in-qr] svg').count() === 1 && (await dp.locator('[data-testid=walk-in-state]').getAttribute('data-state')) === 'waiting', JSON.stringify(made).slice(0, 160))
  ok('…still no price on the desk\'s screen', !/\$\d/.test(await dp.locator('[data-testid=walk-in-done]').innerText()))
  const row = sql(`select user_id || '|' || notes || '|' || payment_method || '|' || (price_nzd > 0) || '|' || duration_minutes || '|' || coalesce(stripe_payment_id, '') from bookings where id = '${made.id}'`)
  ok('The booking: Alice, a walk-in, the club\'s real price, held unpaid', row === `${PEOPLE.alice.id}|Walk-in|card|true|60|`, row)
  // Alice scans it with her own phone and pays.
  const her = await open(b, null, { viewport: { width: 390, height: 844 } })
  await her.page.goto(made.payUrl); await her.page.fill('[data-testid=card]', '4242 4242 4242 4242'); await her.page.click('[data-testid=pay]')
  await her.page.waitForURL(/\/c\/auckland-takapuna\/paid/, { timeout: 20000 }).catch(() => {})
  ok('Her phone: You\'re booked, and an invitation to make an account', /You're booked/.test(await her.page.locator('[data-testid=walkin-paid]').textContent().catch(() => '') ?? ''))
  const paid = await waitFor(async () => (await dp.locator('[data-testid=walk-in-state]').getAttribute('data-state')) === 'paid')
  ok('The desk\'s screen turns green by itself', paid)
  ok('Payment recorded on the booking', sql(`select coalesce(stripe_payment_id, '') from bookings where id = '${made.id}'`).startsWith('pi_test_'))
  await dp.click('[data-testid=sheet-action]')

  // ── Someone new, at the counter (once the owner allows it) ──
  const o = await open(b, 'owner'); const ow = o.page
  await visit(ow, `/admin/setup?venue=${CLUB}`)
  ok('Owner: the walk-ins switch in Club settings, off', (await ow.locator('[data-testid=walk-in-counter-switch]').getAttribute('aria-checked')) === 'false')
  await ow.click('[data-testid=walk-in-counter-switch]')
  await waitFor(() => sql(`select walkin_counter from venue_settings where venue_slug = '${CLUB}'`) === 't')
  ok('…switched on', sql(`select walkin_counter from venue_settings where venue_slug = '${CLUB}'`) === 't')

  await visit(dp, `/admin?tab=bookings&venue=${CLUB}`)
  await dp.click('[data-testid=walk-in-open-bookings]')
  await dp.click('[data-testid=walk-in-tomorrow]'); await dp.waitForSelector('[data-testid=walk-in-time]')
  await dp.locator('[data-testid=walk-in-time]').last().click()
  await dp.click('[data-testid=walk-in-new]')
  await dp.fill('[data-testid=walk-in-name]', 'Sam Morgan'); await dp.fill('[data-testid=walk-in-mobile]', '12345678')
  await dp.click('[data-testid=walk-in-pay-counter]')
  const bad = await Promise.all([dp.waitForResponse(r => r.url().includes('/api/admin/walk-in') && r.request().method() === 'POST'), dp.click('[data-testid=sheet-action]')]).then(([r]) => r.status())
  ok('Someone new: a mobile that isn\'t one is turned away', bad === 400)
  await dp.fill('[data-testid=walk-in-mobile]', '021 333 4444')
  const [r2] = await Promise.all([dp.waitForResponse(r => r.url().includes('/api/admin/walk-in') && r.request().method() === 'POST'), dp.click('[data-testid=sheet-action]')])
  const made2 = await r2.json()
  ok('At the counter: the desk is told what to charge', /^\$\d+\.\d\d$/.test((await dp.locator('[data-testid=walk-in-charge] div').last().textContent())?.trim() ?? ''), JSON.stringify(made2))
  const row2 = sql(`select coalesce(user_id::text, 'none') || '|' || notes || '|' || payment_method from bookings where id = '${made2.id}'`)
  ok('The booking: no account, their name and mobile on it, paid at the counter', row2 === 'none|Walk-in: Sam Morgan · +64213334444|counter', row2)
  await dp.click('[data-testid=sheet-action]')
  await visit(dp, `/admin?tab=bookings&venue=${CLUB}`)
  ok('Bookings shows them by name', await dp.locator(`[data-booking-id="${made2.id}"]`, { hasText: 'Sam Morgan' }).count() === 1)

  // ── Nobody else ──
  const pa = await open(b, 'alice')
  const s1 = await pa.page.evaluate(async c => (await fetch(`/api/admin/walk-in?venueSlug=${c}`)).status, CLUB)
  const s2 = await pa.page.evaluate(async c => (await fetch('/api/admin/walk-in', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ venueSlug: c }) })).status, CLUB)
  ok('A player can\'t see or make walk-ins', s1 === 403 && s2 === 403, `${s1} ${s2}`)
  const s3 = await dp.evaluate(async c => (await fetch('/api/admin/walk-in', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ venueSlug: c, counter: false }) })).status, CLUB)
  ok('Front desk can\'t change the counter switch', s3 === 403, String(s3))
  const s4 = await pa.page.evaluate(async () => (await fetch('/api/profile/mobile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mobile: 'nope' }) })).status)
  ok('Saving a mobile that isn\'t one is refused', s4 === 400)
} finally {
  clean()
}
await done(b)

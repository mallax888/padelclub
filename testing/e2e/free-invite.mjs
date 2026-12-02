// Inviting a mate from Home. Cara has paid for a whole court; she taps a dashed seat on her next game, gets a link
// with nothing to pay, and Ben joins free and shows on her court. Her own price never changes. The invite is refused
// while a friend still owes a share, on a court not paid for yet, and on someone else's booking. Cancelling the court
// takes the free seat with it.
import { chromium, open, visit, ok, done, PEOPLE } from './kit.mjs'
import { execFileSync } from 'node:child_process'
const sql = q => execFileSync('psql', ['-h', '/tmp', '-p', '5434', '-U', 'postgres', '-d', 'padel', '-At', '-F', '|', '-c', q]).toString().trim()
const pick = out => out.split('\n').find(l => /^[0-9a-f-]{36}$/.test(l))
const clean = () => sql(`delete from booking_splits where booking_id in (select id from bookings where notes = 'free-invite'); delete from bookings where notes = 'free-invite'`)
clean()
const court = n => sql(`select id from courts where venue_slug = 'auckland-takapuna' and name = 'Court ${n}' limit 1`)
const book = (who, n, day, time, paid) => pick(sql(`set session_replication_role = replica; insert into bookings (user_id, court_id, date, start_time, end_time, duration_minutes, status, price_nzd, payment_method, notes, stripe_payment_id)
  values ('${PEOPLE[who].id}', '${court(n)}', current_date + ${day}, '${time}', (time '${time}' + interval '1 hour'), 60, 'confirmed', 88, 'card', 'free-invite', ${paid ? `'pi_free_${who}_${n}'` : 'null'}) returning id`))
// Cara's next game: tomorrow at 6 am, the earliest she has.
sql(`update bookings set status = 'cancelled' where user_id = '${PEOPLE.cara.id}' and date = current_date + 1 and start_time < '06:30' and notes is distinct from 'free-invite'`)
const mine = book('cara', 3, 1, '06:00', true)
const b = await chromium.launch()
try {
  const c = await open(b, 'cara'); const p = c.page
  await visit(p, '/home')
  ok('Home: her court shows three dashed seats', await p.locator('[data-testid=invite-seat]').count() === 3)
  await p.locator('[data-testid=invite-seat]').first().click()
  await p.waitForSelector('[data-testid=invite-mate-share]', { timeout: 10000 })
  const sheet = await p.locator('[data-testid=invite-mate-sheet]').innerText()
  ok('Tapping one opens "Invite a mate" right there: free, with WhatsApp, Email and Copy link', /It's on you/.test(sheet) && /WhatsApp/.test(sheet) && /Copy link/.test(sheet), sheet.replace(/\s+/g, ' ').slice(0, 140))
  ok('Still on Home (no trip to My bookings)', new URL(p.url()).pathname === '/home')
  const seat = sql(`select invite_token || '|' || status || '|' || amount_nzd || '|' || coalesce(user_id::text, '') from booking_splits where booking_id = '${mine}'`).split('|')
  ok('A free seat: already paid, nothing to pay', seat[1] === 'paid' && Number(seat[2]) === 0 && seat[3] === '', seat.join(' '))
  await p.click('[data-testid=sheet-action]')
  await p.locator('[data-testid=invite-seat]').nth(1).click(); await p.waitForSelector('[data-testid=invite-mate-share]')
  ok('Tapping again gives the same link, not a second seat', sql(`select count(*) from booking_splits where booking_id = '${mine}'`) === '1')

  const n = await open(b, 'ben'); const q = n.page
  await visit(q, `/join/${seat[0]}`)
  const join = await q.locator('body').innerText()
  ok('Ben\'s link: "Nothing to pay · it\'s on Cara", and no PAY button', /Nothing to pay · it's on Cara/i.test(join) && !/PAY \$/.test(join), join.replace(/\s+/g, ' ').slice(0, 200))
  await q.click('[data-testid=invite-join]')
  await q.waitForURL(/\/mybookings/, { timeout: 15000 })
  ok('He joins and lands on My bookings', /\/mybookings/.test(q.url()))
  ok('The seat is his, still free', sql(`select coalesce(user_id::text, '') || '|' || status || '|' || amount_nzd from booking_splits where booking_id = '${mine}'`) === `${PEOPLE.ben.id}|paid|0.00`)

  await visit(p, '/home')
  const homeTxt = await p.locator('[data-testid=next-game-court]').first().evaluate(e => e.textContent)
  ok('Cara\'s court now shows Ben, with two seats left', /Ben/.test(homeTxt) && await p.locator('[data-testid=invite-seat]').count() === 2, homeTxt)
  ok('…and no "Ben paid" (he paid nothing)', !/Ben paid/.test(await p.locator('main').innerText()))
  await visit(p, '/mybookings')
  const mb = await p.locator('main').innerText()
  ok('My bookings: her price is still the whole court, not "split 2 ways"', !/Split 2 ways/i.test(mb) && /\$88\.00/.test(mb))

  // Refused when it would change money.
  const owes = book('cara', 4, 2, '07:00', true)
  sql(`insert into booking_splits (booking_id, invited_by, user_id, amount_nzd, status) values ('${owes}', '${PEOPLE.cara.id}', '${PEOPLE.alice.id}', 44, 'pending')`)
  const unpaid = book('cara', 2, 3, '07:00', false)
  const bens = book('ben', 2, 4, '07:00', true)
  const ask = id => p.evaluate(async id => { const r = await fetch('/api/invites/seat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookingId: id }) }); return r.status + ' ' + ((await r.json()).error ?? '') }, id)
  const r1 = await ask(owes), r2 = await ask(unpaid), r3 = await ask(bens)
  ok('Refused while a friend still owes a share', r1.startsWith('400') && /paid their share/.test(r1), r1)
  ok('Refused on a court not paid for yet', r2.startsWith('400') && /Pay for the court first/.test(r2), r2)
  ok('Refused on someone else\'s booking', r3.startsWith('403'), r3)

  // Cancelling takes the free seat with it.
  await p.evaluate(async id => fetch('/api/cancel-booking', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookingId: id }) }), mine)
  ok('Cancelled: the free seat goes too', sql(`select status from booking_splits where booking_id = '${mine}'`) === 'cancelled')
  ok('Errors: none on either player\'s pages', c.errors.length === 0 && n.errors.length === 0, [...c.errors, ...n.errors].join(' | '))
} finally {
  clean()
}
await done(b)

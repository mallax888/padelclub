// "Book your usual" on Home opens the booking on Check and pay with the usual time and court already picked. If that
// court is taken, another free one at the same time (and it says so); if every court is taken, the time step stays
// open and says so.
import { chromium, open, visit, ok, done, PEOPLE } from './kit.mjs'
import { execFileSync } from 'node:child_process'
const sql = q => execFileSync('psql', ['-h', '/tmp', '-p', '5434', '-U', 'postgres', '-d', 'padel', '-At', '-c', q]).toString().trim()
const CLUB = 'auckland-takapuna'
const clean = () => sql(`delete from bookings where notes = 'usual-link'`)
clean()
const day = sql(`select to_char(current_date + 6, 'YYYY-MM-DD')`)
const courts = sql(`select name from courts where venue_slug = '${CLUB}' and is_active order by name`).split('\n')
const block = (name, time) => sql(`set session_replication_role = replica; insert into bookings (user_id, court_id, date, start_time, end_time, duration_minutes, status, price_nzd, payment_method, notes)
  select '${PEOPLE.ben.id}', id, '${day}', '${time}', (time '${time}' + interval '90 minutes'), 90, 'confirmed', 0, 'staff_block', 'usual-link' from courts where venue_slug = '${CLUB}' and name = '${name}' limit 1`)
const link = (time, court) => `/book?wl=1&u=${CLUB}&ud=${day}&um=90&ut=${time}&uc=${encodeURIComponent(court)}`
const b = await chromium.launch()
try {
  const a = await open(b, 'alice', { viewport: { width: 390, height: 844 } }); const p = a.page
  const usual = courts[courts.length - 1]
  await visit(p, link('15:00', usual))
  await p.waitForSelector('[data-testid=confirm-continue]', { timeout: 15000 }).catch(() => {})
  const t1 = await p.locator('main').innerText()
  ok('Opens on the last step (Check and pay), not "What time?"', await p.locator('[data-testid=confirm-continue]').isVisible() && !/What time\?/.test(t1), t1.slice(0, 160).replace(/\s+/g, ' '))
  ok(`…at 3:00 pm on ${usual}`, /3:00 pm/.test(t1) && new RegExp(usual.replace(/\s+/, '\\s*'), 'i').test(t1), t1.match(/COURT[^\n]{0,40}/i)?.[0])

  block(usual, '15:00')
  await visit(p, link('15:00', usual))
  await p.waitForSelector('[data-testid=confirm-continue]', { timeout: 15000 }).catch(() => {})
  const t2 = await p.locator('body').innerText()
  ok(`${usual} taken: still the last step, on another court, and it says so`, await p.locator('[data-testid=confirm-continue]').isVisible() && new RegExp(`${usual} is taken then`).test(t2) && !t2.toUpperCase().includes(`${usual.toUpperCase()}\n`), t2.match(/is taken then[^\n]*/)?.[0])

  for (const c of courts) if (c !== usual) block(c, '15:00')
  await visit(p, link('15:00', usual))
  await p.waitForTimeout(2500)
  const t3 = await p.locator('body').innerText()
  ok('Every court taken: stays on "What time?" and says 3:00 pm is taken', /What time\?/.test(t3) && /3:00 pm is taken that day/.test(t3), t3.match(/taken that day[^\n]*/)?.[0])
  ok('Errors: none', a.errors.length === 0, a.errors.join(' | '))
} finally { clean() }
await done(b)

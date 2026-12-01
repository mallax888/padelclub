// An invite link on a phone: who saved the spot, the court, and the same blue PAY button as everywhere else.
// And the morning briefing in the bell opens Today.
import { chromium, devices, open, visit, ok, done, PEOPLE } from './kit.mjs'
import { execFileSync } from 'node:child_process'
const sql = q => execFileSync('psql', ['-h', '/tmp', '-p', '5434', '-U', 'postgres', '-d', 'padel', '-At', '-c', q]).toString().trim()
const pick = out => out.split('\n').find(l => /^[0-9a-f-]{36}$/.test(l))
const TOKEN = 'inviteTestToken_abcdefghij'
const clean = () => sql(`delete from booking_splits where invite_token = '${TOKEN}'; delete from bookings where notes = 'invite-test'; delete from notifications where type = 'briefing' and message like 'Test briefing%'`)
clean()
const court = sql(`select id from courts where venue_slug = 'auckland-takapuna' and name = 'Court 3' limit 1`)
const bk = pick(sql(`set session_replication_role = replica; insert into bookings (user_id, court_id, date, start_time, end_time, duration_minutes, status, price_nzd, payment_method, notes, stripe_payment_id) values ('${PEOPLE.ben.id}', '${court}', current_date + 3, '18:00', '19:30', 90, 'confirmed', 88, 'card', 'invite-test', 'pi_inv') returning id`))
sql(`insert into booking_splits (booking_id, invited_by, user_id, amount_nzd, status, invite_token) values ('${bk}', '${PEOPLE.ben.id}', null, 22, 'pending', '${TOKEN}')`)

const b = await chromium.launch()
const a = await open(b, 'alice', { ...devices['iPhone 13'], colorScheme: 'dark' }); const p = a.page
const v = await visit(p, `/join/${TOKEN}`)
const text = await p.innerText('body')
ok('Invite: says who saved the spot, where and when', /saved you a spot/.test(text) && /Court 3/.test(text), text.slice(0, 200))
const btn = p.locator('[data-testid=invite-join]')
const share = (text.match(/Your share\s*(\$[\d.]+)/) ?? [])[1]
ok('Invite: the blue PAY button with the share', !!share && (await btn.innerText()).replace(/\s+/g, ' ').trim() === `PAY ${share} →`, (await btn.innerText()).replace(/\s+/g, ' ') + ' vs ' + share)
const look = await btn.evaluate(e => { const c = getComputedStyle(e); return { bg: c.backgroundColor, r: c.borderTopLeftRadius, h: e.getBoundingClientRect().height } })
ok('Invite: same colour, corners and size as the other pay buttons', look.bg !== 'rgb(212, 245, 60)' && look.r === '16px' && look.h >= 58, JSON.stringify(look))
ok('Invite: fits the phone screen', !v.wide)
await p.screenshot({ path: process.env.SHOT ?? '/tmp/invite.png', fullPage: true })
ok('No page errors', a.errors.length === 0, a.errors.join(' | '))

sql(`insert into notifications (user_id, type, message) values ('${PEOPLE.owner.id}', 'briefing', 'Test briefing. Yesterday at the club.')`)
const o = await open(b, 'owner'); const q = o.page
await visit(q, '/admin?tab=board'); await q.click('[data-testid=sidebar-bell] button'); await q.waitForTimeout(800)
await q.locator('[data-testid=notif-row]', { hasText: 'Test briefing' }).first().click()
await q.waitForURL(/\/admin\/today/, { timeout: 10000 }).catch(() => {})
ok('Bell: the morning briefing opens Today', q.url().includes('/admin/today'), q.url())
clean()
await done(b)

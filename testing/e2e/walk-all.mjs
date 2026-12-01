// Every page, as each kind of person: it loads, nothing breaks, and on a phone nothing scrolls sideways.
import { chromium, devices, open, visit, ok, done, PEOPLE } from './kit.mjs'
const b = await chromium.launch()
const PAGES = {
  cara: ['/home', '/book', '/book?club=auckland-takapuna', '/mybookings', '/find-a-game', '/players', `/players/${PEOPLE.alice.id}`, '/tournaments', '/ladders', '/membership', '/record-match'],
  owner: ['/admin/today', '/admin?tab=board', '/admin?tab=bookings', '/admin?tab=analytics', '/admin?tab=reports', '/admin?tab=courts', '/admin/setup', '/admin/team', '/players?seg=members', '/tournaments/new', '/ladders/new', '/platform'],
  desk: ['/admin/today', '/admin?tab=board', '/admin?tab=bookings', '/players'],
  null: ['/', '/c/auckland-takapuna', '/auth/login', '/auth/signup', '/auth/forgot-password', '/terms', '/privacy', '/refunds', '/contact', '/club-terms'],
}
for (const [who, paths] of Object.entries(PAGES)) {
  for (const phone of [false, true]) {
    const s = await open(b, who === 'null' ? null : who, phone ? devices['iPhone 13'] : {})
    for (const path of paths) {
      const v = await visit(s.page, path)
      ok(`${who === 'null' ? 'signed out' : who} ${phone ? 'phone' : 'PC'} ${path}`, v.status < 400 && !v.broken && (!phone || !v.wide), `status ${v.status}${v.broken ? ', error screen' : ''}${phone && v.wide ? ', scrolls sideways' : ''}`)
    }
    ok(`${who === 'null' ? 'signed out' : who} ${phone ? 'phone' : 'PC'}: no page errors`, s.errors.length === 0, s.errors.slice(0, 2).join(' | '))
    await s.ctx.close()
  }
}
// Front desk never sees money: the money tabs send them back to Today.
const d = await open(b, 'desk')
for (const tab of ['analytics', 'reports']) { const v = await visit(d.page, `/admin?tab=${tab}`); ok(`front desk sent away from ${tab}`, /\/admin\/today/.test(v.url), v.url) }
await done(b)

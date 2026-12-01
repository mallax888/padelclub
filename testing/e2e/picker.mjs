// The club switcher on Players, Today, the Dashboard, Club settings and New tournament: a slim pill that opens
// Switch club with the country first, then its cities, then its clubs.
import { chromium, devices, open, visit, ok, done } from './kit.mjs'
const b = await chromium.launch()
const s = await open(b, 'owner')
const p = s.page
await visit(p, '/players?venue=auckland-takapuna')
ok('Players: the pill shows Takapuna, Auckland, New Zealand', (await p.textContent('[data-testid=picker-here-country]')).includes('New Zealand') && (await p.textContent('[data-testid=picker-here-city]')) === 'Auckland' && (await p.textContent('[data-testid=picker-here-club]')) === 'Pacific Padel Takapuna')
await p.click('[data-testid=club-picker]')
ok('Players: Switch club opens on New Zealand › Auckland, its 4 clubs, current one ticked', await p.isVisible('[data-testid=club-picker-panel]') && await p.locator('[data-testid^=picker-club-]').count() === 4 && (await p.getAttribute('[data-testid=picker-club-auckland-takapuna]', 'aria-current')) === 'true')
await p.click('[data-testid="picker-country-Australia"]'); await p.click('[data-testid="picker-city-Perth"]')
ok('Players: Australia › Perth shows Perth clubs only', await p.locator('[data-testid^=picker-club-]').count() === 2)
await p.click('[data-testid=picker-club-per-padel360]'); await p.waitForURL(/venue=per-padel360/); await p.waitForLoadState('networkidle')
ok('Players: picking a club opens it', (await p.textContent('[data-testid=picker-here-club]')) === 'Padel360' && !(await p.isVisible('[data-testid=club-picker-panel]')))
await p.click('[data-testid=club-picker]'); await p.keyboard.press('Escape')
ok('Players: Escape closes it', !(await p.isVisible('[data-testid=club-picker-panel]')))

await visit(p, '/admin/today?venue=auckland-takapuna')
await p.click('[data-testid=club-picker]'); await p.click('[data-testid="picker-city-Wellington"]'); await p.click('[data-testid=picker-club-wellington]')
await p.waitForURL(/today\?venue=wellington/); await p.waitForLoadState('networkidle')
ok('Today: picker opens another club', (await p.textContent('[data-testid=picker-here-club]')) === 'Padel House NZ')

await visit(p, '/admin?tab=board')
await p.click('[data-testid=club-picker]'); await p.click('[data-testid="picker-country-Australia"]'); await p.click('[data-testid="picker-city-Sydney"]'); await p.click('[data-testid=picker-club-syd-tribe-padel]')
ok('Dashboard: picker switches club without leaving the page', (await p.textContent('[data-testid=picker-here-club]')) === 'Tribe Padel & Wellness' && (await p.textContent('[data-testid=picker-here-city]')) === 'Sydney')

await visit(p, '/admin/setup?venue=auckland-takapuna')
ok('Club settings: picker shows the club and its status', /Pacific Padel Takapuna ·/.test(await p.textContent('[data-testid=picker-here-club]')))

await visit(p, '/tournaments/new')
ok('New tournament: starts on your home club', (await p.textContent('[data-testid=picker-here-club]')) === 'Pacific Padel Takapuna')
await p.click('[data-testid=club-picker]'); await p.click('[data-testid="picker-city-Wellington"]'); await p.click('[data-testid=picker-club-wellington]')
ok('New tournament: the chosen club shows', (await p.textContent('[data-testid=picker-here-club]')) === 'Padel House NZ')
ok('No page errors', s.errors.length === 0, s.errors.join(' | '))
await s.ctx.close()

const ph = await open(b, 'owner', devices['iPhone 13'])
const v = await visit(ph.page, '/players?venue=auckland-takapuna')
ok('Phone: club name on its own line, no sideways scroll', !v.wide && await ph.page.isVisible('[data-testid=picker-here-club]'))
await ph.page.click('[data-testid=club-picker]'); await ph.page.waitForTimeout(500)
ok('Phone: the three steps stack and stay on screen', !(await ph.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)))
const sheet = await ph.page.locator('[data-testid=club-picker-panel]').boundingBox(), vh = ph.page.viewportSize().height
ok('Phone: Switch club slides up from the bottom, country first', !!sheet && Math.abs(sheet.y + sheet.height - vh) <= 2 && (await ph.page.getAttribute('[data-testid="picker-country-New Zealand"]', 'aria-pressed')) === 'true')
const d = await open(b, 'desk')
await visit(d.page, '/players')
ok('Front desk at one club: no picker', await d.page.locator('[data-testid=club-picker]').count() === 0)
await done(b)

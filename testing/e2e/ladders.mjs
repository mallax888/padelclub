// A ladder: the owner sets one up, three players join in order, the player below challenges the one above, the
// challenge is accepted, the result is entered, and the winner moves up.
import { chromium, open, visit, ok, done, PEOPLE } from './kit.mjs'
import { execFileSync } from 'node:child_process'
const sql = q => execFileSync('psql', ['-h', '/tmp', '-p', '5434', '-U', 'postgres', '-d', 'padel', '-At', '-c', q]).toString().trim()
const pos = who => Number(sql(`select position from ladder_entries e join ladders l on l.id = e.ladder_id where l.name = 'Spring Ladder' and e.player_id = '${PEOPLE[who].id}'`))
const b = await chromium.launch()
const o = await open(b, 'owner')
await visit(o.page, '/ladders/new')
await o.page.fill('[data-testid=ladder-name]', 'Spring Ladder')
while (!/ladders\/[0-9a-f-]{36}/.test(o.page.url())) {
  const next = o.page.locator('[data-testid=create-ladder], [data-testid=flow-continue]').first()
  await next.click(); await o.page.waitForTimeout(1000)
}
const url = new URL(o.page.url()).pathname
ok('Setup: ladder created', /Spring Ladder/.test(await o.page.content()))
await o.ctx.close()

for (const who of ['alice', 'ben', 'cara']) {
  const s = await open(b, who); await visit(s.page, url)
  await s.page.click('[data-testid=join-ladder]'); await s.page.waitForTimeout(1200)
  ok(`${who}: joined`, await s.page.isVisible('[data-testid=my-rank]'))
  await s.ctx.close()
}
ok('Ranks: Alice 1, Ben 2, Cara 3 in the order they joined', pos('alice') === 1 && pos('ben') === 2 && pos('cara') === 3)

const bn = await open(b, 'ben'); await visit(bn.page, url)
ok('Ben: can challenge the player above him', await bn.page.locator('[data-testid=challenge]').count() >= 1)
await bn.page.locator('[data-testid=challenge]').first().click(); await bn.page.waitForTimeout(1200)
ok('Ben: his challenge is waiting', await bn.page.isVisible('[data-testid=outgoing-challenge]') || /waiting/i.test(await bn.page.content()))

const al = await open(b, 'alice'); await visit(al.page, url)
ok('Alice: sees the challenge', await al.page.isVisible('[data-testid=incoming-challenge]'))
await al.page.getByRole('button', { name: 'Accept' }).click(); await al.page.waitForTimeout(1200)
ok('Alice: accepted, can book a court for it', await al.page.isVisible('[data-testid=book-for-challenge]'))
await al.page.getByRole('button', { name: 'Enter result' }).click()
await al.page.getByRole('button', { name: 'Ben Friend won' }).click()
const scoreBox = al.page.locator('[data-testid=accepted-challenge] input, input').last(); await scoreBox.fill('6-4 6-3')
await al.page.getByRole('button', { name: 'Submit result' }).click(); await al.page.waitForTimeout(1500)
ok('Result: Ben moves up to 1, Alice down to 2, Cara stays 3', pos('ben') === 1 && pos('alice') === 2 && pos('cara') === 3, `${pos('ben')} ${pos('alice')} ${pos('cara')}`)
ok('Result: wins and losses counted', sql(`select wins from ladder_entries where player_id = '${PEOPLE.ben.id}'`) === '1' && sql(`select losses from ladder_entries where player_id = '${PEOPLE.alice.id}'`) === '1')
await visit(al.page, url)
const first = await al.page.locator('[data-testid=ladder-row]').first().innerText()
ok('Board: Ben shown at the top', /Ben/.test(first), first.slice(0, 60))
ok('No page errors', bn.errors.length === 0 && al.errors.length === 0, [...bn.errors, ...al.errors].join(' | '))
await done(b)

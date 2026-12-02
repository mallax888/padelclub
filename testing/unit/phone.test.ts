// Unit checks for mobile numbers (lib/phone.ts) and walk-in booking rules (lib/walk-in.ts).
// Run: npx -y tsx@4.19.2 testing/unit/phone.test.ts
import assert from 'node:assert/strict'
import { countryForSlug, localMobile, maskedMobile, normalizeMobile } from '@/lib/phone'
import { freeStarts, walkInNote, walkInName } from '@/lib/walk-in'

let pass = 0
const check = (name: string, fn: () => void) => { fn(); pass++; console.log('PASS ' + name) }

check('NZ mobiles in any common form', () => {
  assert.equal(normalizeMobile('021 123 4567'), '+64211234567')
  assert.equal(normalizeMobile('(021) 123-4567'), '+64211234567')
  assert.equal(normalizeMobile('+64 21 123 4567'), '+64211234567')
  assert.equal(normalizeMobile('0064211234567'), '+64211234567')
  assert.equal(normalizeMobile('027 1234567'), '+64271234567')
  assert.equal(normalizeMobile('0220 123 4567'), '+642201234567')
})
check('not a mobile: landlines, short, letters, empty', () => {
  assert.equal(normalizeMobile('09 123 4567'), null)
  assert.equal(normalizeMobile('021 12'), null)
  assert.equal(normalizeMobile('call me'), null)
  assert.equal(normalizeMobile(''), null)
  assert.equal(normalizeMobile(null), null)
  assert.equal(normalizeMobile('+64 9 123 4567'), null)
})
check('South Africa and Australia by the club\'s country', () => {
  assert.equal(countryForSlug('auckland-takapuna'), 'New Zealand')
  assert.equal(normalizeMobile('082 555 1234', 'South Africa'), '+27825551234')
  assert.equal(normalizeMobile('0412 345 678', 'Australia'), '+61412345678')
  assert.equal(normalizeMobile('082 555 1234', 'New Zealand'), null)
  assert.equal(normalizeMobile('+44 7700 900123'), '+447700900123')
})
check('shown the local way, and masked for the desk', () => {
  assert.equal(localMobile('+64211234567'), '021 123 4567')
  assert.equal(localMobile('+27825551234'), '082 555 1234')
  assert.equal(maskedMobile('+64211234567'), '021 ••• 567')
  assert.equal(localMobile(null), '')
})
check('walk-in: the name and mobile of someone without an account ride on the booking', () => {
  const note = walkInNote({ name: 'Sam Morgan', mobile: '+64211234567' })
  assert.equal(note, 'Walk-in: Sam Morgan · +64211234567')
  assert.deepEqual(walkInName(note), { name: 'Sam Morgan', mobile: '+64211234567' })
  assert.equal(walkInNote(null), 'Walk-in')
  assert.equal(walkInName('Walk-in'), null)
  assert.equal(walkInName('insights-seed'), null)
})
check('walk-in: free start times for a length, inside opening hours, after now', () => {
  const busy = [{ court_id: 'c1', start: 9 * 60, end: 10 * 60 + 30 }]
  const courts = ['c1', 'c2']
  const starts = freeStarts({ courts, busy, open: '07:00', close: '12:00', minutes: 90, from: 8 * 60 + 10 })
  assert.deepEqual(starts.map(s => s.time), ['08:30', '09:00', '09:30', '10:00', '10:30'])
  assert.deepEqual(starts.find(s => s.time === '09:00')!.courts, ['c2'])
  assert.deepEqual(starts.find(s => s.time === '10:30')!.courts, ['c1', 'c2'])
  assert.equal(freeStarts({ courts, busy: [], open: '07:00', close: '08:00', minutes: 90, from: 0 }).length, 0)
})

console.log(`\n${pass} passed, 0 failed`)

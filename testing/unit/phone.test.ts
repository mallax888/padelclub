// Unit checks for mobile numbers (lib/phone.ts), and names on bookings made at the counter earlier (lib/walk-in.ts).
// Run: npx -y tsx@4.19.2 testing/unit/phone.test.ts
import assert from 'node:assert/strict'
import { countryForSlug, localMobile, maskedMobile, normalizeMobile } from '@/lib/phone'
import { walkInName, withWalkInNames } from '@/lib/walk-in'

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
check('a booking made at the counter earlier still shows the name it was made for', () => {
  assert.deepEqual(walkInName('Walk-in: Sam Morgan · +64211234567'), { name: 'Sam Morgan', mobile: '+64211234567' })
  assert.equal(walkInName('Walk-in'), null)
  assert.equal(walkInName('insights-seed'), null)
  assert.equal(withWalkInNames([{ profiles: null, notes: 'Walk-in: Sam Morgan · +64211234567' }])[0].profiles.full_name, 'Sam Morgan')
})

console.log(`\n${pass} passed, 0 failed`)

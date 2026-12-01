// Clubs grouped Country -> City -> Club, for the club picker. Only the clubs passed in are kept (the ones the
// person can manage), and a country or city with none of them is left out. Order follows COUNTRIES and VENUES.
import { COUNTRIES, VENUES } from '@/lib/venues'

export type TreeClub = { slug: string; name: string }
export type TreeCity = { name: string; clubs: TreeClub[] }
export type TreeCountry = { name: string; flag: string; cities: TreeCity[]; count: number }

export function clubTree(choices: TreeClub[]): TreeCountry[] {
  const wanted = new Map(choices.map(c => [c.slug, c]))
  const out: TreeCountry[] = []
  for (const country of COUNTRIES) {
    const cities: TreeCity[] = []
    for (const region of country.regions) {
      const clubs = VENUES.filter(v => v.region === region && wanted.has(v.slug)).map(v => wanted.get(v.slug)!)
      if (clubs.length) cities.push({ name: region, clubs })
    }
    if (cities.length) out.push({ name: country.name, flag: country.flag, cities, count: cities.reduce((n, c) => n + c.clubs.length, 0) })
  }
  // A club whose city isn't listed under any country still has to be pickable.
  const placed = new Set(out.flatMap(c => c.cities.flatMap(t => t.clubs.map(k => k.slug))))
  const rest = choices.filter(c => !placed.has(c.slug))
  if (rest.length) out.push({ name: 'Other', flag: '', cities: [{ name: 'Other', clubs: rest }], count: rest.length })
  return out
}

// Where a club sits in the tree: its country and city names, or null when it isn't in it.
export function placeOf(tree: TreeCountry[], slug: string): { country: string; city: string } | null {
  for (const c of tree) for (const t of c.cities) if (t.clubs.some(k => k.slug === slug)) return { country: c.name, city: t.name }
  return null
}

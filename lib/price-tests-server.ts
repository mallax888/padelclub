// Server-only: a club's price tests (lib/price-tests.ts) for the booking screen and the server's price check.
// An empty list when the 050 database change has not been run, so prices are simply the courts' own.
import type { PriceTest } from '@/lib/price-tests'

export async function loadPriceTests(admin: any, venueSlugs?: string[] | null): Promise<PriceTest[]> {
  let q = admin.from('price_tests').select('id, venue_slug, kind, title, court_id, days, start_time, end_time, change_per_hour, status, starts_on, ends_on, created_at').in('status', ['trying', 'kept'])
  if (venueSlugs) q = q.in('venue_slug', venueSlugs)
  const { data, error } = await q
  if (error) return []
  return ((data ?? []) as any[]).map(t => ({ ...t, start_time: t.start_time ? String(t.start_time).slice(0, 5) : null, end_time: t.end_time ? String(t.end_time).slice(0, 5) : null })) as PriceTest[]
}

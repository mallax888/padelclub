// The line on Membership that says what another plan would have cost over the last month, worked out from what the
// member really booked. What they paid already has their current plan's discount taken off, so it is put back first
// to get the normal price, then each other plan's discount and monthly fee are applied to that.
import type { Plan } from '@/lib/plan-rules'

export type SavingsLine = {
  count: number          // courts booked in the period
  paid: number           // what they paid for them
  currentCost: number    // that plus the current plan's fee
  best: { key: string; name: string; cost: number; saving: number } | null // the cheapest other plan, if it would have saved money
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function planSavings(paidAmounts: number[], current: Plan, plans: Plan[]): SavingsLine | null {
  const amounts = paidAmounts.filter(a => Number.isFinite(a) && a > 0)
  if (amounts.length === 0) return null
  const paid = round2(amounts.reduce((a, b) => a + b, 0))
  const normal = current.discountPercent > 0 && current.discountPercent < 100 ? paid / (1 - current.discountPercent / 100) : paid
  const currentCost = round2(paid + current.price)
  let best: SavingsLine['best'] = null
  for (const p of plans) {
    if (p.key === current.key || !p.active) continue
    const cost = round2(normal * (1 - p.discountPercent / 100) + p.price)
    const saving = round2(currentCost - cost)
    if (saving > 0 && (!best || cost < best.cost)) best = { key: p.key, name: p.name, cost, saving }
  }
  return { count: amounts.length, paid, currentCost, best }
}

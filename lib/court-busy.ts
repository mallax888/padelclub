// Which courts are taken, without saying who booked or what they paid. Players and signed-out visitors read the
// court_busy view (court, date, times and status only), because the bookings table itself is private to the person
// who booked, the people playing in that game and the club team. Until that view is on a database the read falls
// back to the bookings table, so the app works the same either side of the database update.
export async function readBusy<T = any>(sb: any, build: (table: any) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const viaView = await build(sb.from('court_busy'))
  if (!viaView.error) return viaView.data ?? []
  const viaTable = await build(sb.from('bookings'))
  return viaTable.data ?? []
}

// Walk-in bookings were taken out: players book on their own phone. A booking made at the counter while they existed
// carries the person's name in its note ("Walk-in: Sam Morgan · +6421…"), and the club's screens still show it by that name.

export function walkInName(note: string | null | undefined): { name: string; mobile: string } | null {
  const m = /^Walk-in: (.+) · (\+\d{8,15})$/.exec(note ?? '')
  return m ? { name: m[1], mobile: m[2] } : null
}

// Booking rows for the club's screens: someone booked at the counter without an account shows by the name they gave.
export function withWalkInNames<T extends { profiles?: any; notes?: string | null }>(rows: T[]): T[] {
  return rows.map(r => {
    if (r.profiles) return r
    const guest = walkInName(r.notes)
    return guest ? { ...r, profiles: { full_name: guest.name, nickname: null } } : r
  })
}

import { redirect } from 'next/navigation'

// Reminders sent before December 2026 linked here by mistake; My bookings lives at /mybookings.
export default function OldMyBookings() {
  redirect('/mybookings')
}

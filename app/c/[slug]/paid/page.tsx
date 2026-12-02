import { notFound } from 'next/navigation'
import { getVenue } from '@/lib/venues'
import { isKnownClub, signupPathFor } from '@/lib/club-link'
import NotFoundCard from '@/components/ui/NotFoundCard'

export const metadata = { title: 'Booked | PadelMate' }

// Where a walk-in lands on their own phone after paying from the code on the front desk's screen (or backing out).
export default function WalkInPaid({ params, searchParams }: { params: { slug: string }; searchParams?: { cancelled?: string } }) {
  if (!isKnownClub(params.slug)) notFound()
  const venue = getVenue(params.slug)
  if (searchParams?.cancelled) {
    return <NotFoundCard icon="↩︎" kicker={venue.name} title="Payment not finished" testId="walkin-cancelled"
      text="Nothing was charged. Ask at the front desk to show the code again, and pay before the court is let go." action={{ label: `Back to ${venue.name}`, href: `/c/${venue.slug}` }} />
  }
  return <NotFoundCard icon="✓" kicker={venue.name} title="You're booked. Enjoy your game!" testId="walkin-paid"
    text="Your payment went through and your court is yours. Make a free account and you can book from your phone next time."
    action={{ label: 'Make a free account', href: signupPathFor(venue.slug) }} />
}

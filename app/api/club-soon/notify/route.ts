import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { clubStates } from '@/lib/live-clubs'
import { joinClubWaitlist, validEmail } from '@/lib/club-waitlist'

// "Tell me when it opens" on a coming-soon club. Signed in: their own email. Signed out: the email they typed.
export async function POST(request: Request) {
  const b = await request.json().catch(() => null)
  const slug = typeof b?.venueSlug === 'string' ? b.venueSlug : ''
  if ((await clubStates())[slug] !== 'soon') return NextResponse.json({ error: 'That club is not coming soon.' }, { status: 400 })
  const { data: { session } } = await createServerClient().auth.getSession()
  const email = session?.user?.email ?? b?.email
  if (!validEmail(email)) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  const ok = await joinClubWaitlist(createAdminClient() as any, slug, email, session?.user?.id ?? null)
  if (!ok) return NextResponse.json({ error: 'Could not save that. Please try again.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}

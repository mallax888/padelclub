import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { inviteSeat } from '@/lib/invites'

// A link to send a mate from a dashed seat on Home: a seat already waiting for a friend, or (on a court paid for in
// full) a free one. Ownership and timing are checked in inviteSeat.
export async function POST(request: Request) {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  const result = await inviteSeat(createAdminClient(), session.user.id, body?.bookingId)
  if (!result.ok) return NextResponse.json({ error: (result as any).error }, { status: (result as any).status })
  return NextResponse.json({ token: result.token, free: result.free, share: result.share })
}

import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAppUrl } from '@/lib/env'
import { sendDueGiftCards } from '@/lib/gift-cards-server'

// Sends gift cards whose day has come: from 7 am at the club on the day the buyer chose (Christmas morning, say).
// Scheduled for 18:00 UTC, which is 7 am in New Zealand in summer and 6 am in winter.
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'Server misconfigured: CRON_SECRET is not set' }, { status: 500 })
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const sent = await sendDueGiftCards(createAdminClient(), getAppUrl(request))
  return NextResponse.json({ sent })
}

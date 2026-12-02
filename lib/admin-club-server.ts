// Server-only: the club last picked on a club page, and the live clubs, for chooseClub (lib/admin-club.ts).
import { cookies } from 'next/headers'
import { ADMIN_CLUB_COOKIE, chooseClub } from '@/lib/admin-club'
import { liveClubSlugs } from '@/lib/live-clubs'

export const rememberedAdminClub = (): string | null => {
  try { const v = cookies().get(ADMIN_CLUB_COOKIE)?.value; return v ? decodeURIComponent(v) : null } catch { return null }
}

export async function pickAdminClub(slugs: string[], o: { wanted?: string | null; managed?: string | null; home?: string | null }): Promise<string> {
  return chooseClub(slugs, { ...o, remembered: rememberedAdminClub(), live: await liveClubSlugs().catch(() => []) })
}

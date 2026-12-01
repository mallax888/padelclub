import { keepClubAccountsOut } from '@/lib/club-guard'
import { createServerClient } from '@/lib/supabase-server'
import FindGameList from '@/components/matches/FindGameList'
import { loadMatchCounts } from '@/lib/matchmaking-server'

export const metadata = { title: 'Open play' }

export default async function FindGamePage() {
  const supabase = createServerClient()
  await keepClubAccountsOut(supabase, '/find-a-game')
  const { data: { session } } = await supabase.auth.getSession()

  // This runs on the server, which has no idea what timezone the visitor is
  // in, so "today" can't be computed precisely here the way it can in a
  // client component. Querying from yesterday (server's UTC date) errs
  // toward occasionally showing an already-started match rather than
  // hiding a currently-open one for venues ahead of UTC (all of NZ/AU/SA).
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  const { data: matches } = await supabase
    .from('open_matches')
    .select(`
      *,
      courts(name, type),
      open_match_players(id, player_id, status, profiles!player_id(id, full_name, nickname, skill_rating, skill_level))
    `)
    .eq('visibility', 'public')
    .in('status', ['open', 'full'])
    .gte('date', cutoff)
    .order('date', { ascending: true })
    .order('start_time', { ascending: true })

  // The viewer's own rating and home club, so the list can say which games suit
  // them. Either can be null (never rated, no home club), and then the matching
  // controls aren't offered.
  const { data: me } = session
    ? await supabase.from('profiles').select('skill_rating, home_venue_slug').eq('id', session.user.id).maybeSingle()
    : { data: null }
  const viewerRating = me?.skill_rating !== null && me?.skill_rating !== undefined && Number.isFinite(Number(me.skill_rating))
    ? Number(me.skill_rating)
    : null

  // How many matches the viewer and the players in these games have recorded, so a
  // rating can be marked Reliable or New. null (can't be read) hides that.
  const playerIds = [
    ...(session?.user?.id ? [session.user.id] : []),
    ...((matches ?? []) as any[]).flatMap(m => (m.open_match_players ?? []).map((p: any) => p.player_id as string)),
  ]
  const matchCounts = await loadMatchCounts(supabase, playerIds)

  return (
    <div className="max-w-[880px] mx-auto">
      <div className="mb-6" style={{ userSelect: 'none' }}>
        <h1 className="text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>Open play</h1>
        <p className="text-sm mt-1 font-semibold" style={{ color: 'var(--text-primary)' }}>
          Games you can join, soonest first — or open one of your own when you book
        </p>
      </div>
      <FindGameList
        matches={matches ?? []}
        currentUserId={session?.user?.id ?? ''}
        viewerRating={viewerRating}
        homeVenueSlug={me?.home_venue_slug ?? null}
        matchCounts={matchCounts}
      />
    </div>
  )
}

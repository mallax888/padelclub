'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ClubPicker from '@/components/ui/ClubPicker'

// Which club the Today screen is about: the same Country › City › Club picker as Players, or just the club's name
// for someone who looks after one club.
export function VenuePicker({ venues, value }: { venues: { slug: string; name: string }[]; value: string }) {
  if (venues.length <= 1) {
    return (
      <div className="inline-flex items-center rounded-full px-3.5 text-[12.5px] font-bold min-w-0"
        style={{ minHeight: 40, background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
        <span className="truncate">{venues[0]?.name ?? 'Your club'}</span>
      </div>
    )
  }
  return <ClubPicker choices={venues} current={value} hrefPrefix="/admin/today?venue=" className="flex-1 min-w-0 lg:flex-none" />
}

// A screen left open on the front desk should keep telling the truth: reload the
// numbers every minute while the tab is visible.
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, seconds * 1000)
    return () => clearInterval(t)
  }, [router, seconds])
  return null
}

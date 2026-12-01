'use client'
// Choosing a club when you look after more than one: one button that says where you are (Country › City › Club),
// which opens Country, City and Club side by side (stacked on a phone). Replaces the long sliding row of every club.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { clubTree, placeOf, type TreeClub } from '@/lib/club-tree'

const PICKED = { background: 'var(--today-block-bg)', color: 'var(--today-block-fg)', boxShadow: 'var(--today-block-shadow)' } as const
const LABEL = { letterSpacing: '0.14em', color: 'var(--label-blue)' } as const

function Flag({ src }: { src: string }) {
  if (!src) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" aria-hidden className="shrink-0 rounded-[4px]" style={{ width: 22, height: 15, objectFit: 'cover' }} />
}

function Step({ n, label }: { n: number; label: string }) {
  return (
    <div className="flex items-center gap-2.5 px-3 pt-1 pb-2.5">
      <span className="inline-flex items-center justify-center rounded-[8px] text-white text-[12px] font-black shrink-0"
        style={{ width: 24, height: 24, background: 'linear-gradient(160deg, #2c5fc4, #1d3f8d)' }}>{n}</span>
      <span className="text-[12.5px] font-black uppercase" style={LABEL}>{label}</span>
    </div>
  )
}

function Row({ on, children, onClick, href, testId }: { on: boolean; children: React.ReactNode; onClick?: () => void; href?: string; testId: string }) {
  const cls = 'flex items-center justify-between gap-3 w-full min-h-[44px] px-3.5 rounded-[12px] text-[14px] font-extrabold text-left'
  const style = on ? PICKED : { color: 'var(--text-primary)' }
  return href
    ? <Link href={href} onClick={onClick} className={cls} style={style} data-testid={testId} aria-current={on ? 'true' : undefined}>{children}</Link>
    : <button type="button" onClick={onClick} className={cls} style={style} data-testid={testId} aria-pressed={on}>{children}</button>
}

// Picking a club either opens a link (hrefPrefix + slug) or, inside a page that keeps its own state, calls onPick.
// With no club chosen yet (current empty) the button asks to choose one.
export default function ClubPicker({ choices, current, hrefPrefix, onPick, className = 'mb-4', testId = 'club-choices' }: {
  choices: TreeClub[]; current: string; hrefPrefix?: string; onPick?: (slug: string) => void; className?: string; testId?: string
}) {
  const tree = useMemo(() => clubTree(choices), [choices])
  const placed = placeOf(tree, current)
  const here = placed ?? { country: tree[0]?.name ?? '', city: tree[0]?.cities[0]?.name ?? '' }
  const currentName = choices.find(c => c.slug === current)?.name ?? ''
  const [open, setOpen] = useState(false)
  const [country, setCountry] = useState(here.country)
  const [city, setCity] = useState(here.city)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const toggle = () => { if (!open) { setCountry(here.country); setCity(here.city) } setOpen(o => !o) }
  const shownCountry = tree.find(c => c.name === country) ?? tree[0]
  const shownCity = shownCountry?.cities.find(c => c.name === city) ?? shownCountry?.cities[0]
  const herePlace = tree.find(c => c.name === here.country)
  const sep = <span aria-hidden className="self-end pb-[3px] text-[18px] font-black" style={{ color: 'var(--text-subtle)' }}>›</span>

  return (
    <div ref={box} className={`relative ${className}`} data-testid={testId}>
      <button type="button" onClick={toggle} aria-expanded={open} data-testid="club-picker"
        className="flex items-center gap-4 w-full lg:w-auto max-w-full rounded-[18px] pl-5 pr-3 py-3 text-left"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-float)' }}>
        <span className="flex flex-wrap lg:flex-nowrap items-end gap-x-4 gap-y-3 min-w-0 flex-1">
          <span className="shrink-0">
            <span className="block text-[11px] font-black uppercase mb-1" style={LABEL}>Country</span>
            <span className="flex items-center gap-2 text-[15px] font-black" style={{ color: placed ? 'var(--text-primary)' : 'var(--text-subtle)' }} data-testid="picker-here-country">{placed ? <><Flag src={herePlace?.flag ?? ''} />{here.country}</> : 'Choose'}</span>
          </span>
          {sep}
          <span className="shrink-0">
            <span className="block text-[11px] font-black uppercase mb-1" style={LABEL}>City</span>
            <span className="block text-[15px] font-black" style={{ color: placed ? 'var(--text-primary)' : 'var(--text-subtle)' }} data-testid="picker-here-city">{placed ? here.city : 'Choose'}</span>
          </span>
          <span className="hidden lg:contents">{sep}</span>
          <span className="min-w-0 basis-full lg:basis-auto">
            <span className="block text-[11px] font-black uppercase mb-1" style={LABEL}>Club</span>
            <span className="block text-[15px] font-black truncate" style={{ color: placed ? 'var(--text-primary)' : 'var(--text-subtle)' }} data-testid="picker-here-club">{placed ? currentName : 'Choose a club'}</span>
          </span>
        </span>
        <span aria-hidden className="shrink-0 inline-flex items-center justify-center rounded-full text-[13px] font-black"
          style={{ width: 34, height: 34, ...PICKED, transform: open ? 'rotate(180deg)' : undefined }}>▾</span>
      </button>

      {open && shownCountry && (
        <div className="absolute left-0 right-0 lg:right-auto top-full mt-2 z-40 rounded-[20px] overflow-hidden lg:w-[920px] max-w-[calc(100vw-32px)]"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', boxShadow: '0 18px 40px rgba(0,0,0,.35)' }} data-testid="club-picker-panel">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_1.3fr] max-h-[70vh] overflow-y-auto lg:max-h-none">
            <div className="p-3 lg:border-r" style={{ borderColor: 'var(--border)' }}>
              <Step n={1} label="Country" />
              <div className="flex flex-col gap-1">
                {tree.map(c => (
                  <Row key={c.name} on={c.name === shownCountry.name} onClick={() => { setCountry(c.name); setCity(c.cities[0].name) }} testId={`picker-country-${c.name}`}>
                    <span className="flex items-center gap-2.5 min-w-0"><Flag src={c.flag} /><span className="truncate">{c.name}</span></span>
                    <b style={{ color: c.name === shownCountry.name ? 'var(--today-block-fg)' : 'var(--label-blue)' }}>{c.count} ›</b>
                  </Row>
                ))}
              </div>
            </div>
            <div className="p-3 border-t lg:border-t-0 lg:border-r" style={{ borderColor: 'var(--border)' }}>
              <Step n={2} label="City" />
              <div className="flex flex-col gap-1">
                {shownCountry.cities.map(t => (
                  <Row key={t.name} on={t.name === shownCity?.name} onClick={() => setCity(t.name)} testId={`picker-city-${t.name}`}>
                    <span className="truncate">{t.name}</span>
                    <b style={{ color: t.name === shownCity?.name ? 'var(--today-block-fg)' : 'var(--label-blue)' }}>{t.clubs.length} ›</b>
                  </Row>
                ))}
              </div>
            </div>
            <div className="p-3 border-t lg:border-t-0" style={{ borderColor: 'var(--border)' }}>
              <Step n={3} label="Club" />
              <div className="flex flex-col gap-1">
                {(shownCity?.clubs ?? []).map(k => (
                  <Row key={k.slug} on={k.slug === current} href={onPick ? undefined : `${hrefPrefix ?? '?venue='}${encodeURIComponent(k.slug)}`}
                    onClick={() => { setOpen(false); onPick?.(k.slug) }} testId={`picker-club-${k.slug}`}>
                    <span className="truncate">{k.name}</span>
                    {k.slug === current && <span aria-hidden>✓</span>}
                  </Row>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

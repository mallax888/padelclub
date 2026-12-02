'use client'
export default function PrintButton({ label = 'Print this poster', testId = 'poster-print' }: { label?: string; testId?: string }) {
  return <button type="button" onClick={() => window.print()} data-testid={testId} className="btn btn-primary">{label}</button>
}

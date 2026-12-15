const RADIUS = 42
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** The overall score as a ring, with the level under the number. */
export default function ScoreRing({ value, caption }: { value: number; caption: string }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className="relative size-28 shrink-0" role="img" aria-label={`Tổng điểm ${percent}%, mức ${caption}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="10" className="stroke-line-soft" />
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-primary transition-[stroke-dashoffset] duration-500"
          strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)} />
      </svg>
      <div aria-hidden className="absolute inset-0 grid place-content-center text-center">
        <span className="text-2xl leading-none font-extrabold text-text-heading">{percent}%</span>
        <span className="mt-1 text-xs font-semibold text-text-body">{caption}</span>
      </div>
    </div>
  )
}

export const isClock = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

export const QUARTER_HOUR_CLOCKS: string[] = (() => {
  const list: string[] = []
  for (let h = 6; h <= 22; h += 1) {
    for (const m of [0, 15, 30, 45]) {
      if (h === 22 && m > 30) break
      list.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
    }
  }
  return list
})()

/** The first clock offered at or after the given time, or null if none remains. */
export function nextOfferedClock(clock: string): string | null {
  return QUARTER_HOUR_CLOCKS.find((offered) => offered >= clock.slice(0, 5)) ?? null
}

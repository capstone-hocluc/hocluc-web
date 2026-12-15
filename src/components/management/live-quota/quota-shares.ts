/** teacherId → weekly sessions; a teacher not in the map holds no share. */
export type QuotaShares = Record<string, number>

export function sharesTotal(shares: QuotaShares) {
  return Object.values(shares).reduce((sum, count) => sum + count, 0)
}

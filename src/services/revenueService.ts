import { request } from '../lib/api'

export type RevenueGroupBy = 'DAY' | 'MONTH'

export interface RevenueTotals {
  revenue: number
  paidOrders: number
  courseRevenue: number
  packRevenue: number
  starsSold: number
  averageOrderValue: number
}

export interface RevenuePrevious {
  revenue: number
  paidOrders: number
}

export interface RevenueSeriesEntry {
  /** YYYY-MM-DD: the day, or the first day of the month for MONTH grouping. */
  date: string
  revenue: number
  courseRevenue: number
  packRevenue: number
  orders: number
}

export interface RevenueTopCourse {
  title: string
  unitsSold: number
  revenue: number
}

export interface RevenueTopPack {
  name: string
  unitsSold: number
  stars: number
  revenue: number
}

export interface RevenueReport {
  from: string
  to: string
  groupBy: RevenueGroupBy
  totals: RevenueTotals
  previous: RevenuePrevious
  series: RevenueSeriesEntry[]
  topCourses: RevenueTopCourse[]
  topPacks: RevenueTopPack[]
}

export interface RevenueQuery {
  /** Inclusive YYYY-MM-DD, interpreted in Vietnam time. */
  from: string
  to: string
  groupBy?: RevenueGroupBy
}

export async function getRevenueReport(query: RevenueQuery): Promise<RevenueReport> {
  const params = new URLSearchParams({ from: query.from, to: query.to })
  if (query.groupBy) params.set('groupBy', query.groupBy)
  const response = await request<RevenueReport>(`/api/v1/admin/revenue?${params}`, { auth: true })
  if (!response.data) throw new Error('Không nhận được dữ liệu doanh thu.')
  return response.data
}
import Button from '../../console/button'
import Card from '../../console/card'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import { BarChart3 } from '../../console/icons'
import { useRevenueReport, previousLabel } from '../../../hooks/useRevenueReport'
import RevenueRangeControls from './revenue-range-controls'
import RevenueSummary from './revenue-summary'
import RevenueChart from './revenue-chart'
import RevenueTopTables from './revenue-top-tables'
import RevenueSkeleton from './revenue-skeleton'

export default function RevenueManagement({ title }: { title: string }) {
  const model = useRevenueReport()
  const { report, status } = model

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title={title} />
      <RevenueRangeControls
        preset={model.preset}
        range={model.range}
        groupBy={model.groupBy}
        onPreset={model.setPreset}
        onCustomRange={model.setCustomRange}
        onGroupBy={model.setGroupBy}
      />
      {model.rangeError && <Notice tone="danger">{model.rangeError}</Notice>}
      {status === 'loading' && <RevenueSkeleton />}
      {status === 'error' && (
        <Notice tone="danger">
          {model.rangeError ? 'Không tải được dữ liệu doanh thu.' : model.errorMessage}
          <Button appearance="outline" size="sm" onClick={model.reload}>
            Thử lại
          </Button>
        </Notice>
      )}
      {status === 'ready' && report && (
        <>
          <RevenueSummary report={report} previousLabel={previousLabel(model.preset)} />
          {report.totals.paidOrders === 0 ? (
            <Card className="flex flex-col items-center gap-3 py-14">
              <BarChart3 size={28} className="text-text-tertiary" aria-hidden />
              <p className="text-sm text-text-secondary">Chưa có đơn thanh toán trong khoảng thời gian này.</p>
            </Card>
          ) : (
            <>
              <RevenueChart series={report.series} groupBy={report.groupBy} />
              <RevenueTopTables topCourses={report.topCourses} topPacks={report.topPacks} />
            </>
          )}
        </>
      )}
    </section>
  )
}
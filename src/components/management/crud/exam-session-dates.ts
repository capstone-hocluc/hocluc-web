export interface ExamSessionDates {
  examStartDate: string
  examEndDate: string
  registrationOpenDate: string
  registrationCloseDate: string
}

/** The same rules the server checks, so a wrong date is caught at its field before saving. Dates are yyyy-mm-dd. */
export function checkExamSessionDates(d: ExamSessionDates): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!d.examStartDate) errors.examStartDate = 'Chọn ngày thi.'
  if (d.examEndDate && d.examStartDate && d.examEndDate < d.examStartDate)
    errors.examEndDate = 'Ngày thi cuối không được trước ngày thi đầu.'
  const close: string[] = []
  if (d.registrationOpenDate && d.registrationCloseDate && d.registrationCloseDate < d.registrationOpenDate)
    close.push('Hạn đăng ký không được trước ngày mở đăng ký.')
  if (d.registrationCloseDate && d.examStartDate && d.registrationCloseDate > d.examStartDate)
    close.push('Hạn đăng ký phải trước hoặc đúng ngày thi.')
  if (close.length) errors.registrationCloseDate = close.join(' ')
  return errors
}

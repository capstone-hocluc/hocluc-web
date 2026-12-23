export const DEFAULT_ERROR_MESSAGES = {
  400: 'Dữ liệu gửi lên không hợp lệ.',
  401: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu yêu cầu.',
  409: 'Dữ liệu bị xung đột, vui lòng thử lại.',
  422: 'Dữ liệu gửi lên không hợp lệ.',
  429: 'Bạn thao tác quá nhanh, vui lòng thử lại sau.',
  500: 'Có lỗi từ hệ thống, vui lòng thử lại sau.',
  NETWORK: 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lại.',
}

export const ERROR_MESSAGES_BY_CODE: Record<string, string> = {
  EMAIL_ALREADY_REGISTERED: 'Email đã được đăng ký.',
  EMAIL_NOT_FOUND: 'Không tìm thấy email.',
  USER_NOT_FOUND: 'Không tìm thấy tài khoản.',
  REGISTRATION_NOT_PENDING: 'Không tìm thấy đăng ký đang chờ xác nhận.',
  GOOGLE_LOGIN_NOT_CONFIGURED: 'Đăng nhập Google chưa được cấu hình.',
  INVALID_GOOGLE_TOKEN: 'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.',
  GOOGLE_ACCOUNT_NOT_STUDENT: 'Chỉ tài khoản học viên được đăng nhập tại đây.',
  GOOGLE_CONSOLE_ACCESS_DENIED: 'Tài khoản Google không có quyền vào khu vực quản lý.',
  GOOGLE_ACCOUNT_CONFLICT: 'Không thể liên kết tài khoản Google này.',
  MAX_DEVICES_REACHED: 'Đã đạt số phiên đăng nhập tối đa.',
  PASSWORD_MISMATCH: 'Mật khẩu xác nhận không khớp.',
  OLD_PASSWORD_MATCHES_NEW: 'Mật khẩu mới phải khác mật khẩu cũ.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  WRONG_PASSWORD: 'Mật khẩu hiện tại không đúng.',
  INVALID_OTP: 'Mã xác nhận không đúng hoặc đã hết hạn.',
  USER_NOT_ACTIVE: 'Tài khoản chưa hoạt động. Vui lòng xác nhận email hoặc liên hệ hỗ trợ.',
  MAX_ATTEMPTS_REACHED: 'Bạn đã hết lượt làm bài.',
  ATTEMPT_TIME_UP: 'Đã hết thời gian làm bài. Bài làm đã được nộp tự động.',
  ATTEMPT_ALREADY_SUBMITTED: 'Bài làm này đã được nộp.',
  COURSE_IN_USE: 'Khóa đã có chương, bài kiểm tra, học viên hoặc đơn hàng nên không xóa được.',
}

/** What these helpers read from a thrown value: an ApiError, an Error, or anything shaped like them. */
interface ErrorShape {
  status?: number
  code?: string
  message?: string
  errors?: unknown
}

function shape(error: unknown): ErrorShape {
  return error !== null && typeof error === 'object' ? (error as ErrorShape) : {}
}

const MESSAGE_BY_STATUS: Record<string, string> = DEFAULT_ERROR_MESSAGES

/** True for errors worth retrying (transient network/server failures), false for 4xx client errors. */
export function isRetryable(error: unknown) {
  const { status } = shape(error)
  return status === undefined || status >= 500
}

/**
 * Translates known backend codes and falls back to the supplied message or status.
 */
export function getErrorMessage(error: unknown) {
  const { code, message, status } = shape(error)
  if (code && ERROR_MESSAGES_BY_CODE[code]) return ERROR_MESSAGES_BY_CODE[code]
  if (/^Invalid email or password\.?$/i.test(message || '')) return ERROR_MESSAGES_BY_CODE.INVALID_CREDENTIALS
  if (message && status !== 500) return message
  if (status && MESSAGE_BY_STATUS[status]) return MESSAGE_BY_STATUS[status]
  return DEFAULT_ERROR_MESSAGES.NETWORK
}

/**
 * Per-field validation messages the backend returns in `errors`
 * ({ fieldName: message }); empty when the error has none.
 */
export function getFieldErrors(error: unknown): Record<string, string> {
  const { errors } = shape(error)
  return errors && typeof errors === 'object' ? (errors as Record<string, string>) : {}
}

/** Stream failures may have neither a code nor an HTTP status. Never echo diagnostics. */
export function assistantError(failure: unknown): string {
  const { code, status } = (failure ?? {}) as { code?: string; status?: number }
  if (code === 'AI_DOCUMENT_VERSION_CONFLICT') return 'Đề đã thay đổi, hãy tải lại trang trước khi sửa tiếp.'
  if (code === 'AI_COMPOSE_SUBJECT_REQUIRED') return 'Bạn muốn soạn môn nào?'
  if (code === 'AI_ASSISTANT_MESSAGE_TOO_LONG') return 'Tin nhắn dài quá, hãy rút gọn lại hoặc đính kèm tệp.'
  switch (status) {
    case 401: return 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.'
    case 403: return 'Bạn chưa có quyền thực hiện thao tác này.'
    case 409: return 'Bạn đang có một đề khác đang soạn, hãy đợi hoặc dừng đề đó rồi thử lại.'
    case 413: return 'Tệp quá lớn, hãy chọn tệp nhỏ hơn.'
    case 429: return 'Trợ lý AI đang bận, hãy thử lại sau ít phút.'
    default: return 'Trợ lý AI tạm thời không khả dụng, hãy thử lại sau hoặc liên hệ quản trị viên.'
  }
}

import { FileText, Send } from '../console/icons'
import ChatComposerBox from '../console/chat/chat-composer-box'
import type { ChatThreadController } from '../../hooks/useChatThreadController'
import type { ChatButton, ChatNotice } from './chat-kit'
import FormulaPreview from './FormulaPreview'
import FormulaTextarea from '../ui/math/FormulaTextarea'

/**
 * The bottom of an open conversation: why nothing can be sent when that is the case, the files waiting to go,
 * what a formula in the draft will look like, and the message box itself.
 */
export default function ChatComposer({
  thread,
  canSend,
  blockedReason,
  attachmentsEnabled,
  attachmentsUnavailableLabel,
  onTyping,
  Button,
  Notice,
}: {
  thread: ChatThreadController
  canSend: boolean
  blockedReason: string
  attachmentsEnabled: boolean
  /** What a reader who cannot attach anything at all is told; nothing is shown without it. */
  attachmentsUnavailableLabel?: string
  onTyping: () => void
  Button: ChatButton
  Notice: ChatNotice
}) {
  const {
    draft,
    setDraft,
    attachments,
    setAttachments,
    pendingSend,
    setPendingSend,
    busy,
    uploading,
    composerError,
    setComposerError,
    sendLocked,
    send,
    attach,
  } = thread
  return (
    <form
      className="space-y-3 px-4 pb-4"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {!canSend && <Notice tone="warning">{blockedReason}</Notice>}
      {composerError && <Notice tone="danger">{composerError}</Notice>}
      {attachments.length > 0 && (
        <ul className="space-y-1 text-sm text-text-primary">
          {attachments.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-2">
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                disabled={busy || Boolean(pendingSend)}
                onClick={() =>
                  setAttachments((previous) => previous.filter((item) => item.id !== file.id))
                }
              >
                Bỏ tệp
              </button>
            </li>
          ))}
        </ul>
      )}
      <FormulaPreview text={draft} className="border-card-border" />
      <ChatComposerBox
        hint="Enter để gửi · Shift+Enter để xuống dòng"
        field={
          <FormulaTextarea
            ariaLabel="Tin nhắn"
            rows={3}
            unstyled
            className="block min-h-20 w-full resize-none bg-transparent px-4 py-3 text-base text-text-primary outline-none placeholder:text-input-placeholder-text disabled:cursor-not-allowed"
            placeholder="Viết tin nhắn…"
            value={draft}
            disabled={sendLocked}
            onValueChange={(value) => {
              setDraft(value)
              onTyping()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void send()
              }
            }}
          />
        }
        action={
          <Button
            type="submit"
            disabled={!canSend || busy || uploading || (!draft.trim() && !attachments.length)}
          >
            <Send size={16} />
            {busy ? 'Đang gửi…' : pendingSend ? 'Thử gửi lại' : 'Gửi'}
          </Button>
        }
        tools={
          attachmentsEnabled ? (
            <label
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-text-secondary focus-within:ring-2 focus-within:ring-input-primary-focus-border ${sendLocked || uploading ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-card-background hover:text-text-primary'}`}
            >
              <FileText size={16} aria-hidden="true" />
              {uploading ? 'Đang tải tệp…' : 'Đính kèm ảnh / PDF'}
              <input
                aria-label="Đính kèm ảnh hoặc PDF"
                className="sr-only"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={sendLocked || uploading}
                onChange={(event) => {
                  void attach(event.target.files)
                  event.target.value = ''
                }}
              />
            </label>
          ) : (
            attachmentsUnavailableLabel && (
              <p className="py-1.5 text-sm text-text-tertiary">{attachmentsUnavailableLabel}</p>
            )
          )
        }
      />
      {pendingSend && !busy && (
        <p className="text-xs text-text-tertiary">
          Tin chưa được xác nhận. Thử gửi lại sẽ dùng cùng mã tin để tránh gửi trùng.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setPendingSend(null)
              setDraft('')
              setAttachments([])
              setComposerError('')
            }}
          >
            Hủy tin chưa gửi
          </button>
        </p>
      )}
    </form>
  )
}

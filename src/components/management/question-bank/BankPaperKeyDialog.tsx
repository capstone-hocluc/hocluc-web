import { useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import {
  rereadBankPaper,
  uploadBankAnswerKey,
  type BankKeyResult,
  type BankKeySource,
  type BankSource,
} from '../../../services/questionBankService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import BankPaperKeyFields from './BankPaperKeyFields'
import BankPaperKeySummary from './BankPaperKeySummary'

export default function BankPaperKeyDialog({ source, reread, onClose, onApplied, onQueued }: {
  source: BankSource
  reread: boolean
  onClose: () => void
  onApplied: () => void
  onQueued: (source: BankSource) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [answerSource, setAnswerSource] = useState<BankKeySource>(
    source.answerSource === 'PUBLISHED_KEY' ? 'PUBLISHED_KEY' : 'REFERENCE_KEY',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<BankKeyResult | null>(null)
  const title = reread ? 'Đọc lại đề' : result ? 'Kết quả nạp đáp án' : 'Nạp đáp án'

  async function submit() {
    if (busy || result || (!reread && !file)) return
    setBusy(true)
    setError('')
    try {
      if (reread) {
        onQueued(await rereadBankPaper(source.id, file, answerSource))
      } else if (file) {
        setResult(await uploadBankAnswerKey(source.id, file, answerSource))
        onApplied()
      }
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      title={title + ' · ' + source.title}
      onClose={onClose}
      dismissable={!busy}
      onSubmit={submit}
      footer={result ? (
        <Button onClick={onClose}>Đóng</Button>
      ) : (
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" disabled={busy || (!reread && !file)}>
            {busy ? 'Đang gửi...' : reread ? 'Xác nhận đọc lại' : 'Nạp đáp án'}
          </Button>
        </>
      )}
    >
      <div className="flex flex-col gap-4">
        {result || (busy && !reread) ? <BankPaperKeySummary result={result} /> : (
          <>
            <BankPaperKeyFields
              file={file}
              answerSource={answerSource}
              optional={reread}
              disabled={busy}
              onFile={setFile}
              onSource={setAnswerSource}
            />
            {reread && <Notice tone="warning">AI sẽ đọc lại toàn bộ đề và lượt đọc này tốn token.</Notice>}
          </>
        )}
        {error && <Notice tone="danger">{error}</Notice>}
      </div>
    </ConsoleDialog>
  )
}

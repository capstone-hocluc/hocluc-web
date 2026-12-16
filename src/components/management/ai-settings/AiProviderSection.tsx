import { useState } from 'react'
import ConfirmDialog from '../../console/confirm-dialog'
import Notice from '../../console/notice'
import { useAiSettings } from '../../../hooks/useAiSettings'
import AiSettingsSkeleton from './AiSettingsSkeleton'
import AiWorkersStatus from './AiWorkersStatus'
import ProviderTable from './ProviderTable'

export default function AiProviderSection() {
  const state = useAiSettings()
  const [confirmingDisable, setConfirmingDisable] = useState(false)
  if (state.loading) return <AiSettingsSkeleton />
  return (
    <>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      {!state.secretSavingAvailable && (
        <Notice tone="warning">
          Máy chủ chưa có khóa mã hóa cho cấu hình AI. Không thể lưu khóa mới.
        </Notice>
      )}
      {state.statusError && <Notice tone="warning">{state.statusError}</Notice>}
      <AiWorkersStatus />
      <ProviderTable state={state} onDisable={() => setConfirmingDisable(true)} />
      {confirmingDisable && (
        <ConfirmDialog
          title="Tắt AI của hệ thống?"
          description="Soạn đề, đọc đề, giải bài và trợ lý sẽ ngừng cho tới khi bật lại một nhà cung cấp. Cấu hình đã lưu vẫn được giữ."
          cancelLabel="Huỷ"
          confirmLabel="Tắt AI"
          variant="danger"
          busy={state.busy}
          onCancel={() => setConfirmingDisable(false)}
          onConfirm={() => {
            void state.disable().then(() => setConfirmingDisable(false))
          }}
        />
      )}
    </>
  )
}

import Button from '../../ui/Button'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { useLiveClassFeedback } from './useLiveClassFeedback'

interface LiveClassFeedbackProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  onChanged?: () => void
}

/** "Was this class useful?" while the feedback window is open; the answer stays changeable. */
export default function LiveClassFeedback({ liveClass, size = 'sm', onChanged }: LiveClassFeedbackProps) {
  const feedback = useLiveClassFeedback(liveClass, onChanged)

  if (!liveClass.canGiveFeedback) return null

  return (
    <div className="flex flex-col items-start gap-1.5">
      <p className="text-sm font-semibold text-text-heading">Buổi học có giúp ích cho bạn không?</p>
      <div className="flex gap-2">
        <Button
          size={size}
          appearance={feedback.helpful === true ? 'fill' : 'outline'}
          aria-pressed={feedback.helpful === true}
          disabled={feedback.busy}
          onClick={() => void feedback.send(true)}
        >
          Có
        </Button>
        <Button
          size={size}
          appearance={feedback.helpful === false ? 'fill' : 'outline'}
          aria-pressed={feedback.helpful === false}
          disabled={feedback.busy}
          onClick={() => void feedback.send(false)}
        >
          Chưa
        </Button>
      </div>
      {feedback.error && (
        <p className="text-sm text-danger" role="alert">
          {feedback.error}
        </p>
      )}
    </div>
  )
}

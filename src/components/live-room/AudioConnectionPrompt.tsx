import Button from '../console/button'

interface AudioConnectionPromptProps {
  message: string
  onConnect: () => void
}

export default function AudioConnectionPrompt({ message, onConnect }: AudioConnectionPromptProps) {
  return (
    <div role="group" aria-label="Kết nối âm thanh lớp học" className="pointer-events-none absolute inset-0 z-10 grid place-items-center p-4">
      <div className="pointer-events-auto flex max-w-full flex-col items-center gap-3 rounded-2xl border border-card-border bg-card-background p-5 text-center shadow-lg">
        <p role="status" className="font-semibold text-text-primary">{message}</p>
        <Button type="button" onClick={onConnect}>Bật âm thanh</Button>
      </div>
    </div>
  )
}

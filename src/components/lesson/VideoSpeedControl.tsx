import { Check } from '../console/icons'
import Button from '../ui/Button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/DropdownMenu'
import { PLAYBACK_RATES } from './use-video-session'

interface VideoSpeedControlProps {
  rate: number
  onChange: (rate: number) => void
}

function VideoSpeedControl({ rate, onChange }: VideoSpeedControlProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" appearance="outline" aria-label={`Tốc độ phát: ${rate}x`}>
          Tốc độ: {rate}x
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[140px]">
        {PLAYBACK_RATES.map((option) => (
          <DropdownMenuItem
            key={option}
            onSelect={() => onChange(option)}
            className={option === rate ? 'text-primary-text' : undefined}
          >
            <Check size={16} aria-hidden="true" className={option === rate ? '' : 'opacity-0'} />
            {option}x
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default VideoSpeedControl

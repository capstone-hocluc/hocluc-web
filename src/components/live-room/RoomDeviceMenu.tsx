import { Check, ChevronUp } from 'lucide-react'
import type { VideoDeviceKind, VideoDevices } from '../../hooks/useVideoDevices'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuHeader, DropdownMenuItem,
  DropdownMenuSection, DropdownMenuTrigger,
} from '../tailgrids/core/dropdown'

const TITLES = { microphone: 'Micrô', speaker: 'Loa', camera: 'Camera' }
const AUDIO_KINDS = ['microphone', 'speaker'] as const
const CAMERA_KINDS = ['camera'] as const

interface RoomDeviceMenuProps {
  controls: VideoDevices
  group: 'audio' | 'camera'
}

export default function RoomDeviceMenu({ controls, group }: RoomDeviceMenuProps) {
  const kinds = group === 'audio' ? AUDIO_KINDS : CAMERA_KINDS
  const label = group === 'audio' ? 'Chọn micrô và loa' : 'Chọn camera'

  return (
    <DropdownMenu onOpenChange={(open) => { if (open) controls.refresh() }}>
      <DropdownMenuTrigger
        aria-label={label}
        className="-ml-1 mt-1 grid h-11 w-7 shrink-0 cursor-pointer place-items-center rounded-lg text-text-secondary hover:bg-background-gray-secondary focus-visible:ring-2 focus-visible:ring-button-primary-focus-ring"
      >
        <ChevronUp size={16} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent placement="top start" className="max-h-[50dvh] w-64 max-w-[90vw] overflow-y-auto p-1">
        {kinds.map((kind: VideoDeviceKind) => {
          const section = controls.devices?.[kind]
          const options = section?.options.filter((device) => device.deviceId) ?? []
          return (
            <DropdownMenuSection
              key={kind}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={section?.active ? [`${kind}:${section.active}`] : []}
              onSelectionChange={(keys) => {
                if (keys === 'all') return
                const device = options.find(({ deviceId }) => keys.has(`${kind}:${deviceId}`))
                if (device) void controls.selectDevice(kind, device.deviceId)
              }}
            >
              <DropdownMenuHeader>{TITLES[kind]}</DropdownMenuHeader>
              {options.length === 0 && <DropdownMenuItem id={`${kind}:empty`} isDisabled>Không có thiết bị</DropdownMenuItem>}
              {options.map(({ deviceId, label }, index) => (
                <DropdownMenuItem key={deviceId} id={`${kind}:${deviceId}`} textValue={label || `${TITLES[kind]} ${index + 1}`}>
                  <span className="min-w-0 flex-1 truncate">{label || `${TITLES[kind]} ${index + 1}`}</span>
                  {deviceId === section?.active && <Check size={16} aria-hidden="true" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSection>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

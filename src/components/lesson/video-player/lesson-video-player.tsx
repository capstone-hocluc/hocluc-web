import type { RefObject } from 'react'
import {
  MediaPlayer,
  MediaProvider,
  isVideoProvider,
  type MediaProviderAdapter,
} from '@vidstack/react'
import { DefaultVideoLayout, defaultLayoutIcons } from '@vidstack/react/player/layouts/default'
import '@vidstack/react/player/styles/default/theme.css'
import '@vidstack/react/player/styles/default/layouts/video.css'
import { PLAYBACK_RATES } from '../use-video-session'
import { PLAYER_TRANSLATIONS } from './player-translations'
import './lesson-video-player.css'

interface Props {
  src: string
  title: string
  /** Receives the underlying <video>, which the page reads for watch time and the session for resuming. */
  videoRef: RefObject<HTMLVideoElement | null>
  onRateChange: (rate: number) => void
  onLoadedMetadata: () => void
  onError: () => void
  onTimeUpdate: () => void
  onPause: () => void
  onEnded?: () => void
}

// A YouTube or Vimeo link is recognised from the address; a signed storage link needs its type.
function source(src: string) {
  if (/youtu\.?be|vimeo\.com/i.test(src)) return src
  return { src, type: /\.webm(\?|$)/i.test(src) ? ('video/webm' as const) : ('video/mp4' as const) }
}

/** The lesson video: seek bar with time preview, volume slider, speed menu, fullscreen and keyboard keys. */
export default function LessonVideoPlayer({
  src,
  title,
  videoRef,
  onRateChange,
  onLoadedMetadata,
  onError,
  onTimeUpdate,
  onPause,
  onEnded,
}: Props) {
  const attach = (provider: MediaProviderAdapter | null) => {
    videoRef.current = isVideoProvider(provider) ? provider.video : null
  }

  return (
    <MediaPlayer
      className="lesson-video-player"
      src={source(src)}
      title={title}
      playsInline
      keyShortcuts={{
        togglePaused: 'k Space',
        toggleMuted: 'm',
        toggleFullscreen: 'f',
        seekBackward: 'j J ArrowLeft',
        seekForward: 'l L ArrowRight',
        volumeUp: 'ArrowUp',
        volumeDown: 'ArrowDown',
      }}
      onProviderChange={attach}
      onProviderSetup={attach}
      onRateChange={(rate) => onRateChange(rate)}
      onLoadedMetadata={onLoadedMetadata}
      onError={onError}
      onTimeUpdate={onTimeUpdate}
      onPause={onPause}
      onEnded={onEnded}
    >
      <MediaProvider />
      <DefaultVideoLayout
        icons={defaultLayoutIcons}
        translations={PLAYER_TRANSLATIONS}
        playbackRates={[...PLAYBACK_RATES]}
        seekStep={10}
        colorScheme="dark"
        // The full bottom bar fits the lesson column; the corner layout is kept for phones.
        smallLayoutWhen={({ width, height }) => width < 480 || height < 240}
        slots={{ googleCastButton: null, airPlayButton: null }}
      />
    </MediaPlayer>
  )
}

import type { DetailedHTMLProps, HTMLAttributes } from 'react'

// Zoom's Video SDK draws videos into <video-player> elements, which must sit inside a <video-player-container>.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'video-player-container': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>
    }
  }
}

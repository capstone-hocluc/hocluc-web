import type { Stream, VideoClient } from '@zoom/videosdk'

/** A Zoom Video SDK client: one class room inside HocLuc. */
export type VideoSdkClient = typeof VideoClient
export type VideoSdkStream = typeof Stream
export type VideoSdkParticipant = ReturnType<VideoSdkClient['getAllUser']>[number]

/** Zoom rejects a failed call with `{ reason }`; the room shows that reason, or the fallback. */
export function videoSdkFailure(error: unknown, fallback: string) {
  if (typeof error === 'object' && error !== null && 'reason' in error && typeof error.reason === 'string' && error.reason) {
    return error.reason
  }
  return error instanceof Error && error.message ? error.message : fallback
}

export function videoSdkErrorCode(error: unknown) {
  if (typeof error !== 'object' || error === null) return undefined
  if ('errorCode' in error && typeof error.errorCode === 'number') return error.errorCode
  return 'code' in error && typeof error.code === 'number' ? error.code : undefined
}

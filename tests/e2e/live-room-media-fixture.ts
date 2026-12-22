import type { Page } from '@playwright/test'
import type { LiveRoomChatMessage } from '../../src/services/liveClassService'
import { installQuizFixture } from './quiz-permissions-fixture'
import { installRoadmapFixture } from './roadmap-fixture'

const CLASS_ID = 'room-media'
const SDK_MOCK = `
const listeners = new Map();
const emit = (name, payload) => listeners.get(name)?.forEach(listener => listener(payload));
const self = { userId: 1, displayName: 'Học viên', audio: '', muted: false };
let status = 'Stopped';
const teacher = location.pathname.startsWith('/console/teacher/');
let activeSharer = 0;
let audioAttempts = 0;
let microphones = [
  { deviceId: 'default', label: 'Micrô mặc định' },
  { deviceId: 'mic-usb', label: 'Micrô USB' },
];
const speakers = [
  { deviceId: 'default', label: 'Loa mặc định' },
  { deviceId: 'speaker-usb', label: 'Loa USB' },
];
const cameras = [
  { deviceId: 'camera-built-in', label: 'Camera tích hợp' },
  { deviceId: 'camera-usb', label: 'Camera USB' },
];
let activeMicrophone = 'default';
let activeSpeaker = 'default';
let activeCamera = 'camera-built-in';
window.roomDeviceCalls = [];
const recording = {
  getCloudRecordingStatus: () => status,
  canStartRecording: () => !!window.roomRecordingEnabled,
  startCloudRecording: async () => {
    if (window.rejectRoomRecording) return { errorCode: 7200 };
    status = 'Recording';
    emit('recording-change', status);
    return '';
  },
  stopCloudRecording: async () => {
    status = 'Stopped';
    emit('recording-change', status);
    return '';
  },
};
const stream = {
  startAudio: async ({ mute, microphoneId, speakerId }) => {
    window.roomDeviceCalls.push(['startAudio', microphoneId, speakerId]);
    audioAttempts += 1;
    if (window.roomAudioBlocked === 'reject' && (audioAttempts === 1 || !navigator.userActivation.isActive)) {
      throw Error('Missing user gesture');
    }
    if (self.audio) throw Error('Audio already connected');
    activeMicrophone = microphoneId ?? 'default';
    activeSpeaker = speakerId ?? 'default';
    self.audio = 'computer';
    self.muted = mute;
    emit('user-updated');
    if (window.roomAudioBlocked === 'autoplay') emit('auto-play-audio-failed');
  },
  unmuteAudio: async () => {
    self.muted = false;
    emit('current-audio-change');
    return '';
  },
  muteAudio: async () => {
    self.muted = true;
    emit('current-audio-change');
    return '';
  },
  getMicList: () => microphones,
  getSpeakerList: () => speakers,
  getCameraList: () => cameras,
  getActiveMicrophone: () => activeMicrophone,
  getActiveSpeaker: () => activeSpeaker,
  getActiveCamera: () => activeCamera,
  switchMicrophone: async (id) => {
    window.roomDeviceCalls.push(['switchMicrophone', id]);
    activeMicrophone = id;
  },
  switchSpeaker: async (id) => {
    window.roomDeviceCalls.push(['switchSpeaker', id]);
    if (window.rejectRoomSpeakerSwitch) return { errorCode: 6012 };
    activeSpeaker = id;
  },
  switchCamera: async (id) => {
    window.roomDeviceCalls.push(['switchCamera', id]);
    activeCamera = id;
  },
  startVideo: async ({ cameraId } = {}) => {
    window.roomDeviceCalls.push(['startVideo', cameraId]);
    activeCamera = cameraId ?? 'camera-built-in';
    self.bVideoOn = true;
    emit('user-updated');
  },
  stopVideo: async () => {
    self.bVideoOn = false;
    emit('user-updated');
  },
  attachVideo: async () => document.createElement('video-player'),
  detachVideo: async () => [],
  isStartShareScreenWithVideoElement: () => true,
  isShareLocked: () => Boolean(window.roomShareLocked),
  lockShare: async (locked) => {
    window.roomShareLocked = locked;
  },
  startShareScreen: async (target) => {
    if (getComputedStyle(target).display === 'none' || !target.clientWidth) throw Error('Share target has no layout');
    if (window.rejectRoomShare) return { errorCode: 6200 };
    self.sharerOn = true;
    emit('user-updated');
  },
  getActiveShareUserId: () => activeSharer,
  attachShareView: async () => {
    const player = document.createElement('video-player');
    player.textContent = 'Remote screen';
    return player;
  },
  detachShareView: async () => '',
};
const client = {
  init: async () => {},
  join: async () => {},
  leave: async () => {},
  getMediaStream: () => stream,
  getCurrentUserInfo: () => self,
  getAllUser: () => [self],
  getRecordingClient: () => recording,
  isHost: () => teacher,
  on: (name, listener) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(listener);
  },
  off: (name, listener) => listeners.get(name)?.delete(listener),
};
window.dispatchRoomEvent = (name, payload) => {
  if (name === 'device-change' && payload) {
    microphones = payload;
    if (!microphones.some(device => device.deviceId === activeMicrophone)) activeMicrophone = 'default';
  }
  if (name === 'active-share-change') activeSharer = payload.state === 'Active' ? payload.userId : 0;
  if (name === 'passively-stop-share') {
    self.sharerOn = false;
    emit('user-updated');
  }
  if (name === 'recording-change') status = payload;
  emit(name, payload);
};
export default { createClient: () => client, destroyClient: async () => {} };
`

interface RoomFixtureOptions {
  unsupportedShare?: boolean
  teacher?: boolean
  blockedAudio?: 'reject' | 'autoplay'
}

export async function openLiveRoom(page: Page, { unsupportedShare = false, teacher = false, blockedAudio }: RoomFixtureOptions = {}) {
  if (teacher) await installQuizFixture(page, 'TEACHER')
  else await installRoadmapFixture(page)
  if (blockedAudio) {
    await page.addInitScript((mode) => Object.assign(window, { roomAudioBlocked: mode }), blockedAudio)
  }
  if (unsupportedShare) {
    await page.addInitScript(() => Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: undefined }))
  }
  await page.route(/(?:@zoom_videosdk|@zoom\/videosdk\/dist\/index\.esm)\.js(?:\?|$)/, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: SDK_MOCK }),
  )

  const answer = (data: unknown) => ({ json: { success: true, status: 200, data } })
  await page.route(`**/api/v1/live-classes/${CLASS_ID}/room`, (route) => route.fulfill(answer({
    liveClassId: CLASS_ID,
    title: 'Phòng học kiểm thử',
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 3600_000).toISOString(),
    embedded: true,
    signature: 'mock-signature',
    sessionName: CLASS_ID,
    userName: 'Học viên',
    provider: 'ZOOM_VIDEO_SDK',
    role: teacher ? 1 : 0,
  })))

  const messages: LiveRoomChatMessage[] = [
    { id: 1, text: 'Lời chào từ giảng viên', sender: 'Giảng viên', sentAt: new Date().toISOString(), mine: false },
  ]
  await page.route(`**/api/v1/live-classes/${CLASS_ID}/room/chat**`, (route) => {
    const request = route.request()
    if (request.method() === 'POST') {
      const { text } = request.postDataJSON() as { text: string }
      const message = { id: messages.length + 1, text, sender: 'Học viên', sentAt: new Date().toISOString(), mine: true }
      messages.push(message)
      return route.fulfill(answer(message))
    }
    const after = Number(new URL(request.url()).searchParams.get('after'))
    return route.fulfill(answer(messages.filter((message) => message.id > after)))
  })

  await page.goto(`/${teacher ? 'console/teacher' : 'student'}/live-classes/${CLASS_ID}/room`, { waitUntil: 'domcontentloaded' })
}

export function roomEvent(page: Page, event: string, payload?: unknown) {
  return page.evaluate(({ event, payload }) => {
    const room = window as unknown as { dispatchRoomEvent: (event: string, payload?: unknown) => void }
    room.dispatchRoomEvent(event, payload)
  }, { event, payload })
}

export function roomDeviceCalls(page: Page) {
  return page.evaluate(() => (window as unknown as { roomDeviceCalls: Array<Array<string | null>> }).roomDeviceCalls)
}

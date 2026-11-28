import type { ZoomForm } from '../../../services/zoomSettingsService'
export const zoomFields: {
  key: Exclude<keyof ZoomForm, 'enabled'>
  label: string
  secret?: boolean
}[] = [
  { key: 'oauthClientId', label: 'OAuth client ID' },
  { key: 'oauthClientSecret', label: 'OAuth client secret', secret: true },
  { key: 'redirectUri', label: 'Địa chỉ chuyển hướng OAuth' },
  { key: 'sdkKey', label: 'SDK key' },
  { key: 'sdkSecret', label: 'SDK secret', secret: true },
  { key: 'webhookSecret', label: 'Khóa webhook', secret: true },
  { key: 'accountId', label: 'Account ID' },
  { key: 'clientId', label: 'Server-to-server client ID' },
  { key: 'clientSecret', label: 'Server-to-server client secret', secret: true },
]

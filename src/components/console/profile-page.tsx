import { useState, type FormEvent } from 'react'
import { FileText, GraduationCap, LockKeyhole, UserRound, type LucideIcon } from './icons'
import MentorSelfProfile from './mentor-self-profile'
import TeacherDocumentsTab from './teacher-documents/TeacherDocumentsTab'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { getErrorMessage, getFieldErrors } from '../../lib/errors'
import { ROLE_LABELS } from '../../lib/role-home'
import {
  changePassword,
  updateProfile,
  type UpdateProfileRequest,
} from '../../services/userService'
import { Card } from '../tailgrids/core/card'
import { Input } from '../tailgrids/core/input'
import { Label } from '../tailgrids/core/label'
import { TextArea } from '../tailgrids/core/text-area'
import { TextField } from '../tailgrids/core/text-field'
import { cn } from '../../lib/cn'
import Button from './button'
import ProfileAvatar from './profile-avatar'

export type ProfileTab = 'account' | 'mentor' | 'documents' | 'security'

const TABS: { id: ProfileTab; title: string; description: string; icon: LucideIcon }[] = [
  { id: 'account', title: 'Tài khoản', description: 'Thông tin cá nhân', icon: UserRound },
  { id: 'mentor', title: 'Hồ sơ Mentor', description: 'Thành tích và kinh nghiệm', icon: GraduationCap },
  { id: 'documents', title: 'Giấy tờ', description: 'Bằng cấp và chứng chỉ', icon: FileText },
  { id: 'security', title: 'Bảo mật', description: 'Mật khẩu đăng nhập', icon: LockKeyhole },
]

function Feedback({ message, error }: { message: string; error?: boolean }) {
  if (!message) return null
  return (
    <p role={error ? 'alert' : 'status'} className={cn('text-sm', error ? 'text-danger' : 'text-success')}>
      {message}
    </p>
  )
}

/** The profile fields the backend may refuse, by the label the form gives them. */
const FIELD_LABELS: Record<string, string> = {
  lastName: 'Họ',
  firstName: 'Tên',
  displayName: 'Tên hiển thị',
  phone: 'Số điện thoại',
  bio: 'Giới thiệu',
}

function AccountTab() {
  const { profile, loadCurrentUser } = useCurrentUser()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [rejected, setRejected] = useState<string[]>([])
  // Counts saves: the form is rebuilt after each one so its fields show what the server kept.
  const [saved, setSaved] = useState(0)
  if (!profile) return null

  const finish = (text: string, error = false) => {
    setMessage(text)
    setFailed(error)
    setBusy(false)
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '').trim()
    const payload: UpdateProfileRequest = {
      firstName: text('firstName'),
      lastName: text('lastName'),
      displayName: text('displayName') || undefined,
      phone: text('phone') || undefined,
      bio: text('bio') || undefined,
    }
    setBusy(true)
    setRejected([])
    try {
      await updateProfile(payload)
      await loadCurrentUser()
      setSaved((count) => count + 1)
      finish('Đã lưu thay đổi.')
    } catch (err) {
      const fields = Object.keys(getFieldErrors(err)).filter((field) => field in FIELD_LABELS)
      setRejected(fields)
      finish(
        fields.length
          ? `Kiểm tra lại ${fields.map((field) => FIELD_LABELS[field]).join(', ')}.`
          : getErrorMessage(err) || 'Không lưu được thay đổi.',
        true
      )
    }
  }

  // A value belongs on the TextField: it hands its own value to the input inside, so one set on the input is ignored.
  const field = (name: string, value?: string) => ({
    name,
    defaultValue: value ?? '',
    invalid: rejected.includes(name),
    // Only marks the field: the default behaviour would also block the next submit, silently, until the mark is gone.
    validationBehavior: 'aria' as const,
    className: 'w-full gap-2.5',
  })

  return (
    <Card className="bg-transparent p-5">
      <h2 className="mb-6 text-xl leading-7 font-semibold text-text-primary">Thông tin tài khoản</h2>
      <ProfileAvatar profile={profile} />
      <form className="mt-6 space-y-6" onSubmit={onSubmit} key={saved}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <TextField {...field('lastName', profile.lastName)}>
            <Label>Họ</Label>
            <Input className="w-full" placeholder="Nhập họ" />
          </TextField>
          <TextField {...field('firstName', profile.firstName)}>
            <Label>Tên</Label>
            <Input className="w-full" placeholder="Nhập tên" />
          </TextField>
          <TextField {...field('displayName', profile.displayName)}>
            <Label>Tên hiển thị</Label>
            <Input className="w-full" placeholder="Nhập tên hiển thị" />
          </TextField>
          <TextField {...field('phone', profile.phone)} type="tel">
            <Label>Số điện thoại</Label>
            <Input className="w-full" placeholder="Ví dụ: 0912345678" />
          </TextField>
          <TextField className="w-full gap-2.5" readOnly>
            <Label>Email</Label>
            <Input value={profile.email} readOnly className="w-full" placeholder="ten@email.com" />
          </TextField>
          <TextField className="w-full gap-2.5" readOnly>
            <Label>Vai trò hiện tại</Label>
            <Input value={ROLE_LABELS[profile.role]} readOnly className="w-full" placeholder="Chưa có vai trò" />
          </TextField>
          <TextField {...field('bio', profile.bio)} className="col-span-1 w-full gap-2.5 md:col-span-2">
            <Label>Giới thiệu</Label>
            <TextArea rows={4} className="w-full" placeholder="Nhập giới thiệu ngắn" />
          </TextField>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Feedback message={message} error={failed} />
          <Button type="submit" disabled={busy}>
            {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function SecurityTab() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const value = (key: string) => String(form.get(key) ?? '')
    if (value('newPassword') !== value('confirmPassword')) {
      setMessage('Mật khẩu xác nhận không khớp.')
      setFailed(true)
      return
    }
    setBusy(true)
    try {
      await changePassword({
        oldPassword: value('oldPassword'),
        newPassword: value('newPassword'),
        confirmPassword: value('confirmPassword'),
      })
      formElement.reset()
      setMessage('Đã đổi mật khẩu.')
      setFailed(false)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không đổi được mật khẩu.')
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="bg-transparent p-5">
      <h2 className="mb-6 text-xl leading-7 font-semibold text-text-primary">Đổi mật khẩu</h2>
      <form className="max-w-md space-y-5" onSubmit={onSubmit}>
        <TextField className="w-full gap-2.5">
          <Label>Mật khẩu hiện tại</Label>
          <Input name="oldPassword" type="password" autoComplete="current-password" className="w-full" required placeholder="Nhập mật khẩu hiện tại" />
        </TextField>
        <TextField className="w-full gap-2.5">
          <Label>Mật khẩu mới</Label>
          <Input name="newPassword" type="password" autoComplete="new-password" className="w-full" required placeholder="Nhập mật khẩu mới" />
        </TextField>
        <TextField className="w-full gap-2.5">
          <Label>Nhập lại mật khẩu mới</Label>
          <Input name="confirmPassword" type="password" autoComplete="new-password" className="w-full" required placeholder="Nhập lại mật khẩu mới" />
        </TextField>
        <div className="flex items-center justify-between gap-3">
          <Feedback message={message} error={failed} />
          <Button type="submit" disabled={busy} className="ml-auto">
            {busy ? 'Đang lưu...' : 'Đổi mật khẩu'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

// NextAdmin profile layout: title + tab list on the left, form card on the right.
function ProfilePage({ initialTab }: { initialTab?: ProfileTab }) {
  const [tab, setTab] = useState<ProfileTab>(() => {
    if (initialTab) return initialTab
    return new URLSearchParams(window.location.search).get('tab') === 'documents'
      ? 'documents'
      : 'account'
  })
  const { profile } = useCurrentUser()
  // The mentor profile is written while working as a mentor; documents belong to teachers.
  const tabs = TABS.filter(
    ({ id }) =>
      (id !== 'mentor' || profile?.role === 'MENTOR') &&
      (id !== 'documents' || profile?.role === 'TEACHER')
  )
  const current = tabs.some(({ id }) => id === tab) ? tab : 'account'

  return (
    <div className="space-y-5">
      <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.5px] text-text-primary sm:text-[30px]">Hồ sơ cá nhân</h1>
      <div className="flex max-w-full flex-col gap-y-6 rounded-xl border-[0.5px] border-card-border bg-card-background p-0 md:flex-row lg:min-h-150">
        <nav className="flex w-full shrink-0 flex-col gap-2 self-stretch border-card-border px-3 py-6 lg:max-w-84.5 lg:border-r">
          {tabs.map(({ id, title, description, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-active={current === id}
              onClick={() => setTab(id)}
              className="flex w-full items-start gap-3 rounded-xl p-2 text-left hover:bg-background-gray-secondary_alt/45 data-[active=true]:bg-background-gray-secondary_alt"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border-secondary-alt bg-background-gray-secondary_alt text-icon-secondary">
                <Icon size={20} />
              </span>
              <span className="flex flex-col items-start gap-1">
                <span className="text-sm font-semibold text-text-primary">{title}</span>
                <span className="text-xs text-text-tertiary">{description}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="w-full flex-1 p-6">
          {current === 'account' ? (
            <AccountTab />
          ) : current === 'mentor' ? (
            <MentorSelfProfile />
          ) : current === 'documents' ? (
            <TeacherDocumentsTab />
          ) : (
            <SecurityTab />
          )}
        </div>
      </div>
    </div>
  )
}

export default ProfilePage

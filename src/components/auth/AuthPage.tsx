import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, NotebookPen } from '../console/icons'
import BrandAuthShell from './BrandAuthShell'
import DevQuickLogin from './DevQuickLogin'
import GoogleSignInButton from './GoogleSignInButton'
import { swapAuthForm } from './swap-auth-form'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { ApiError } from '../../lib/api'
import { getErrorMessage } from '../../lib/errors'
import { pendingAuthEmail, setPendingAuthEmail } from '../../lib/auth-email'
import { getPasswordHelper, getPasswordIssues, validatePassword } from '../../lib/passwordRules'
import { showSuccessToast } from '../../lib/toastBus'
import type { UserRole } from '../../services/userService'
import {
  confirmAccount,
  forgotPassword,
  googleAuth,
  logout,
  login as loginAccount,
  registerStudent,
  resendOtp,
  resetPassword,
} from '../../services/authService'

// Tạm thời, chỉ chạy local: đăng nhập nhanh bằng tài khoản dev. Không hiện ở bản production.
const DEV_LEARNERS = [{ label: 'Học viên', email: 'amle3365@gmail.com' }] as const
const DEV_PASSWORD = 'hocluc@2026'

const DEFAULT_ALLOWED_ROLES: readonly UserRole[] = ['STUDENT']

function googleErrorText(error: unknown) {
  return getErrorMessage(error)
}

function AuthPage({
  mode: initialMode = 'login',
  verificationEmail = '',
  onModeChange,
  onContinue,
  onBack,
  allowedRoles = DEFAULT_ALLOWED_ROLES,
  rejectedRoleMessage = 'Tài khoản này không có quyền truy cập khu vực học tập.',
}) {
  const { loadCurrentUser, clearCurrentUser } = useCurrentUser()
  const [mode, setMode] = useState(initialMode)
  const [authEmail, setAuthEmail] = useState('')
  const [verificationInputEmail, setVerificationInputEmail] = useState(() =>
    pendingAuthEmail('verification')
  )
  const [authPassword, setAuthPassword] = useState('')
  const [signupForm, setSignupForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    confirmPassword: '',
  })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [inactiveAccount, setInactiveAccount] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  // Shown under the Google button on both tabs: one sign-in serves login and registration alike.
  const [googleError, setGoogleError] = useState('')
  const [loginErrors, setLoginErrors] = useState<Record<string, string>>({})
  const [registerLoading, setRegisterLoading] = useState(false)
  const [registerSuccess, setRegisterSuccess] = useState('')
  const [registerErrors, setRegisterErrors] = useState<Record<string, string>>({})
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [recoveryStep, setRecoveryStep] = useState(1)
  const [resendCountdown, setResendCountdown] = useState(0)
  const [recoveryLoading, setRecoveryLoading] = useState(false)
  const [recoverySuccess, setRecoverySuccess] = useState('')
  const [recoveryForm, setRecoveryForm] = useState({
    email: pendingAuthEmail('reset'),
    otp: '',
    password: '',
    confirmPassword: '',
  })
  const [recoveryErrors, setRecoveryErrors] = useState<Record<string, string>>({})
  const [verificationCode, setVerificationCode] = useState('')
  const [verificationLoading, setVerificationLoading] = useState(false)
  const [verificationError, setVerificationError] = useState('')
  const [verificationSuccess, setVerificationSuccess] = useState('')
  const [verificationCountdown, setVerificationCountdown] = useState(60)
  const recoveryTimers = useRef([])
  const recoveryIntervals = useRef([])
  const verificationTimers = useRef([])
  const verificationIntervals = useRef([])
  const formRef = useRef<HTMLFormElement>(null)
  const isSignup = mode === 'signup'
  const isEmailVerification = mode === 'verify-email'
  const isRecovery = mode === 'forgot-password' || mode === 'reset-password'

  const clearRecoveryTimers = () => {
    recoveryTimers.current.forEach((timer) => window.clearTimeout(timer))
    recoveryTimers.current = []
    recoveryIntervals.current.forEach((interval) => window.clearInterval(interval))
    recoveryIntervals.current = []
  }

  const resetRecovery = () => {
    clearRecoveryTimers()
    setRecoveryStep(1)
    setResendCountdown(0)
    setRecoveryLoading(false)
    setRecoverySuccess('')
    setRecoveryErrors({})
    setRecoveryForm({
      email: pendingAuthEmail('reset'),
      otp: '',
      password: '',
      confirmPassword: '',
    })
    setShowPassword(false)
  }

  const clearVerificationTimers = () => {
    verificationTimers.current.forEach((timer) => window.clearTimeout(timer))
    verificationTimers.current = []
    verificationIntervals.current.forEach((interval) => window.clearInterval(interval))
    verificationIntervals.current = []
  }

  const startVerificationCountdown = () => {
    verificationIntervals.current.forEach((interval) => window.clearInterval(interval))
    verificationIntervals.current = []
    setVerificationCountdown(60)
    const interval = window.setInterval(() => {
      setVerificationCountdown((current) => {
        if (current <= 1) {
          window.clearInterval(interval)
          return 0
        }
        return current - 1
      })
    }, 1000)
    verificationIntervals.current.push(interval)
  }

  const resetVerification = () => {
    clearVerificationTimers()
    setVerificationCode('')
    setVerificationLoading(false)
    setVerificationError('')
    setVerificationSuccess('')
    setVerificationCountdown(60)
  }

  useEffect(() => {
    setMode(initialMode)
    if (initialMode === 'verify-email') {
      resetRecovery()
      resetVerification()
      startVerificationCountdown()
    } else if (initialMode === 'forgot-password') {
      resetRecovery()
    } else if (initialMode === 'reset-password') {
      clearRecoveryTimers()
      setRecoveryStep(2)
      setRecoveryLoading(false)
      setRecoverySuccess('')
      setRecoveryErrors({})
    } else {
      resetRecovery()
    }
  }, [initialMode])

  useEffect(
    () => () => {
      clearRecoveryTimers()
      clearVerificationTimers()
    },
    []
  )

  const switchMode = (nextMode) => {
    setLoginError('')
    setLoginErrors({})
    setMode(nextMode)
    onModeChange?.(nextMode)
  }
  // Login and signup swap inside the open dialog, then the new form's first field takes focus.
  const toggleSignup = () => {
    const nextMode = isSignup ? 'login' : 'signup'
    swapAuthForm(
      isSignup ? 'back' : 'forward',
      () => switchMode(nextMode),
      () => {
        const form = formRef.current
        form?.closest('.brand-auth-card')?.scrollTo({ top: 0 })
        form?.querySelector('input')?.focus({ preventScroll: true })
      }
    )
  }
  const openRecovery = () => {
    resetRecovery()
    switchMode('forgot-password')
  }
  const backToLogin = () => {
    clearVerificationTimers()
    resetRecovery()
    switchMode('login')
  }
  const updateRecovery = (key, value) => {
    if (key === 'email') setPendingAuthEmail('reset', value)
    setRecoveryForm((current) => ({ ...current, [key]: value }))
    setRecoveryErrors((current) => ({ ...current, [key]: '' }))
    setRecoverySuccess('')
  }
  const updateSignup = (key, value) => {
    setSignupForm((current) => ({ ...current, [key]: value }))
    setRegisterErrors((current) => ({ ...current, [key]: '', general: '' }))
    setRegisterSuccess('')
  }
  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  const passwordIssues = getPasswordIssues
  const passwordHelper = getPasswordHelper(authPassword)
  const recoveryPasswordHelper = getPasswordHelper(recoveryForm.password)
  const currentVerificationEmail = (verificationEmail || verificationInputEmail || authEmail).trim()
  const verificationCountdownLabel = `00:${String(verificationCountdown).padStart(2, '0')}`

  const submitRecoveryEmail = async () => {
    if (recoveryLoading) return
    const email = recoveryForm.email.trim()
    const nextErrors: Record<string, string> = {}
    if (!email) nextErrors.email = 'Vui lòng nhập email đã đăng ký.'
    else if (!isValidEmail(email)) nextErrors.email = 'Email chưa đúng định dạng.'
    setRecoveryErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setRecoveryLoading(true)
    setRecoverySuccess('')
    clearRecoveryTimers()
    try {
      const response = await forgotPassword({ email })
      setPendingAuthEmail('reset', email)
      setRecoveryForm((current) => ({ ...current, email }))
      setRecoverySuccess(
        response?.message || 'Nếu email đã được đăng ký, mã đặt lại mật khẩu đã được gửi.'
      )
      setRecoveryStep(2)
      setResendCountdown(60)
      const interval = window.setInterval(() => {
        setResendCountdown((current) => {
          if (current <= 1) {
            window.clearInterval(interval)
            return 0
          }
          return current - 1
        })
      }, 1000)
      recoveryIntervals.current.push(interval)
    } catch (error) {
      const fieldErrors = error?.errors && typeof error.errors === 'object' ? error.errors : {}
      setRecoveryErrors({
        email:
          fieldErrors.email ||
          getErrorMessage(error) ||
          'Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại.',
      })
    } finally {
      setRecoveryLoading(false)
    }
  }

  const resendResetOtp = async () => {
    if (recoveryLoading || resendCountdown > 0) return
    const email = recoveryForm.email.trim()
    if (!email) {
      setRecoveryErrors((current) => ({
        ...current,
        otp: 'Không tìm thấy email khôi phục. Vui lòng quay lại và nhập email.',
      }))
      return
    }

    setRecoveryLoading(true)
    setRecoverySuccess('')
    clearRecoveryTimers()
    try {
      const response = await forgotPassword({ email })
      setRecoverySuccess(response?.message || 'Nếu email đã được đăng ký, mã đặt lại mật khẩu đã được gửi.')
      setResendCountdown(60)
      const interval = window.setInterval(() => {
        setResendCountdown((current) => {
          if (current <= 1) {
            window.clearInterval(interval)
            return 0
          }
          return current - 1
        })
      }, 1000)
      recoveryIntervals.current.push(interval)
    } catch (error) {
      setRecoveryErrors((current) => ({
        ...current,
        otp: getErrorMessage(error) || 'Không thể gửi lại mã. Vui lòng thử lại.',
      }))
    } finally {
      setRecoveryLoading(false)
    }
  }

  const submitResetPassword = async () => {
    if (recoveryLoading) return
    const email = recoveryForm.email.trim()
    const otp = recoveryForm.otp.trim()
    const nextErrors: Record<string, string> = {}

    if (!email) nextErrors.email = 'Vui lòng nhập email đã đăng ký.'
    else if (!isValidEmail(email)) nextErrors.email = 'Email chưa đúng định dạng.'
    else if (!otp) nextErrors.otp = 'Vui lòng nhập mã xác nhận.'

    const issues = passwordIssues(recoveryForm.password)
    if (!recoveryForm.password) nextErrors.password = 'Vui lòng nhập mật khẩu mới.'
    else if (issues.length) nextErrors.password = issues.join(' · ')
    if (!recoveryForm.confirmPassword)
      nextErrors.confirmPassword = 'Vui lòng xác nhận mật khẩu mới.'
    else if (recoveryForm.password !== recoveryForm.confirmPassword)
      nextErrors.confirmPassword = 'Hai mật khẩu chưa khớp.'

    setRecoveryErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setRecoveryLoading(true)
    setRecoverySuccess('')
    clearRecoveryTimers()
    try {
      const response = await resetPassword({ email, otp, newPassword: recoveryForm.password })
      setPendingAuthEmail('reset', '')
      showSuccessToast(
        response?.message || 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.'
      )
      backToLogin()
    } catch (error) {
      const fieldErrors = error?.errors && typeof error.errors === 'object' ? error.errors : {}
      const hasFieldErrors = Boolean(
        fieldErrors.otp || fieldErrors.newPassword || fieldErrors.password
      )
      setRecoveryErrors({
        otp: fieldErrors.otp || (!hasFieldErrors ? getErrorMessage(error) : '') || '',
        password: fieldErrors.newPassword || fieldErrors.password || '',
      })
    } finally {
      setRecoveryLoading(false)
    }
  }

  const submitVerification = async () => {
    if (verificationLoading) return
    const code = verificationCode.trim()
    if (!code) {
      setVerificationError('Vui lòng nhập mã xác nhận.')
      return
    }
    if (!isValidEmail(currentVerificationEmail)) {
      setVerificationError('Không tìm thấy email đăng ký. Vui lòng đăng ký lại.')
      return
    }

    setVerificationLoading(true)
    setVerificationError('')
    setVerificationSuccess('')
    clearVerificationTimers()
    try {
      await confirmAccount({
        email: currentVerificationEmail,
        otp: code,
      })
      setPendingAuthEmail('verification', '')
      setVerificationInputEmail('')
      setVerificationCode('')
      clearVerificationTimers()
      resetRecovery()
    } catch (error) {
      const fieldErrors = error?.errors && typeof error.errors === 'object' ? error.errors : {}
      setVerificationError(
        fieldErrors.otp ||
          fieldErrors.code ||
          fieldErrors.OTP ||
          getErrorMessage(error) ||
          'Xác nhận tài khoản không thành công. Vui lòng kiểm tra mã và thử lại.'
      )
      setVerificationLoading(false)
      return
    }
    // The account is confirmed and signed in; should the profile fail to load, the student signs in by hand.
    try {
      const profile = await loadCurrentUser()
      if (!allowedRoles.includes(profile.role)) {
        try { await logout() } finally { clearCurrentUser() }
        switchMode('login')
        return
      }
      onContinue?.(profile)
    } catch {
      switchMode('login')
    } finally {
      setVerificationLoading(false)
    }
  }

  const handleVerificationResend = async () => {
    if (verificationLoading || verificationCountdown > 0) return
    if (!isValidEmail(currentVerificationEmail)) {
      setVerificationError('Không tìm thấy email đăng ký. Vui lòng đăng ký lại.')
      return
    }

    setVerificationLoading(true)
    setVerificationError('')
    try {
      const response = await resendOtp({ email: currentVerificationEmail })
      showSuccessToast(response?.message || 'Nếu email đã được đăng ký, mã đặt lại mật khẩu đã được gửi.')
      // The previous code is no longer valid once a new one is issued.
      setVerificationCode('')
      startVerificationCountdown()
    } catch (error) {
      const fieldErrors = error?.errors && typeof error.errors === 'object' ? error.errors : {}
      setVerificationError(
        fieldErrors.email || getErrorMessage(error) || 'Không thể gửi lại mã. Vui lòng thử lại.'
      )
    } finally {
      setVerificationLoading(false)
    }
  }

  const submitLogin = async (credentials?: { email: string; password: string }) => {
    if (loginLoading) return
    const email = (credentials?.email ?? authEmail).trim()
    const password = credentials?.password ?? authPassword
    const nextErrors: Record<string, string> = {}

    if (!email) nextErrors.email = 'Vui lòng nhập email.'
    else if (!isValidEmail(email)) nextErrors.email = 'Email không hợp lệ.'
    if (!password) nextErrors.password = 'Vui lòng nhập mật khẩu.'

    setLoginErrors(nextErrors)
    setLoginError('')
    setInactiveAccount(false)
    if (Object.keys(nextErrors).length) return

    setLoginLoading(true)
    try {
      await loginAccount({ email, password, audience: 'LEARNER' })
      const profile = await loadCurrentUser()
      if (!allowedRoles.includes(profile.role)) {
        try { await logout() } finally { clearCurrentUser() }
        setLoginError(rejectedRoleMessage)
        return
      }
      onContinue?.(profile)
    } catch (error) {
      const fieldErrors = error?.errors && typeof error.errors === 'object' ? error.errors : {}
      setLoginErrors(fieldErrors)
      setInactiveAccount(error instanceof ApiError && error.code === 'USER_NOT_ACTIVE')
      setLoginError(
        getErrorMessage(error) || 'Đăng nhập không thành công. Vui lòng kiểm tra email và mật khẩu.'
      )
    } finally {
      setLoginLoading(false)
    }
  }

  // Same post-auth path as submitLogin: tokens are already stored by
  // googleAuth() through the shared ensureTokenData() helper, so from here
  // on this is identical to a normal login - load the profile, gate on
  // role, then hand off to the same onContinue navigation. The backend
  // alone decides whether this credential was a login or a first-time
  // registration; nothing here branches on that.
  const handleGoogleCredential = async (idToken: string) => {
    if (googleLoading) return
    setGoogleLoading(true)
    setGoogleError('')
    try {
      await googleAuth({ idToken })
      const profile = await loadCurrentUser()
      if (!allowedRoles.includes(profile.role)) {
        try { await logout() } finally { clearCurrentUser() }
        setGoogleError(rejectedRoleMessage)
        return
      }
      onContinue?.(profile)
    } catch (error) {
      setGoogleError(googleErrorText(error))
    } finally {
      setGoogleLoading(false)
    }
  }

  const submitRegister = async () => {
    if (registerLoading) return

    const email = authEmail.trim()
    const firstName = signupForm.firstName.trim()
    const lastName = signupForm.lastName.trim()
    const phone = signupForm.phone.trim()
    const nextErrors: Record<string, string> = {}

    if (!lastName) nextErrors.lastName = 'Vui lòng nhập họ.'
    if (!firstName) nextErrors.firstName = 'Vui lòng nhập tên.'
    if (!email) nextErrors.email = 'Vui lòng nhập email.'
    else if (!isValidEmail(email)) nextErrors.email = 'Email chưa đúng định dạng.'
    if (!phone) nextErrors.phone = 'Vui lòng nhập số điện thoại.'
    nextErrors.password = validatePassword(authPassword)
    if (!signupForm.confirmPassword) nextErrors.confirmPassword = 'Vui lòng xác nhận mật khẩu.'
    else if (authPassword !== signupForm.confirmPassword)
      nextErrors.confirmPassword = 'Mật khẩu xác nhận không khớp.'

    Object.keys(nextErrors).forEach((key) => {
      if (!nextErrors[key]) delete nextErrors[key]
    })
    setRegisterErrors(nextErrors)
    setRegisterSuccess('')
    if (Object.keys(nextErrors).length) return

    setRegisterLoading(true)
    try {
      const response = await registerStudent({
        email,
        password: authPassword,
        firstName,
        lastName,
        phone,
        role: 'STUDENT',
      })

      setRegisterSuccess(
        response?.message || 'Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.'
      )
      onContinue?.(email)
    } catch (error) {
      const fieldErrors = error?.errors && typeof error.errors === 'object' ? error.errors : {}
      setRegisterErrors({
        ...fieldErrors,
        general: getErrorMessage(error) || 'Đăng ký không thành công. Vui lòng thử lại.',
      })
    } finally {
      setRegisterLoading(false)
    }
  }

  const handleRecoverySubmit = () => {
    if (recoveryLoading) return
    if (recoveryStep === 1) {
      submitRecoveryEmail()
      return
    }
    submitResetPassword()
  }

  const renderRecoveryStep = () => {
    const isStepOne = recoveryStep === 1
    const resendCountdownLabel = `00:${String(resendCountdown).padStart(2, '0')}`
    const buttonLabel = recoveryLoading
      ? isStepOne
        ? 'Đang gửi mã...'
        : 'Đang đặt lại...'
      : isStepOne
        ? 'Gửi mã xác nhận'
        : 'Đặt lại mật khẩu'

    return (
      <div className={`hl-auth-recovery ${recoveryLoading ? 'is-loading' : ''}`}>
        <div className="hl-auth-heading hl-auth-heading--compact">
          <h1>Quên mật khẩu</h1>
          <p>
            {isStepOne ? (
              'Nhập email để nhận mã xác nhận.'
            ) : (
              <>
                Nếu email <strong>{recoveryForm.email || 'của bạn'}</strong> đã được đăng ký, bạn sẽ nhận được mã đặt lại mật khẩu.
              </>
            )}
          </p>
        </div>

        {isStepOne && recoverySuccess && (
          <div className="hl-auth-success" role="status">
            {recoverySuccess}
          </div>
        )}

        <div className="hl-auth-step" key={recoveryStep}>
          {isStepOne ? (
            <label className="hl-auth-label">
              Email
              <span className={`hl-auth-input ${recoveryErrors.email ? 'has-error' : ''}`}>
                <Mail size={19} />
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={recoveryForm.email}
                  onChange={(event) => updateRecovery('email', event.target.value)}
                  autoComplete="email"
                />
              </span>
              {recoveryErrors.email && (
                <small className="hl-auth-error">{recoveryErrors.email}</small>
              )}
            </label>
          ) : (
            <>
              <label className="hl-auth-label">
                Email
                <span className={`hl-auth-input ${recoveryErrors.email ? 'has-error' : ''}`}>
                  <Mail size={19} />
                  <input
                    type="email"
                    value={recoveryForm.email}
                    onChange={(event) => updateRecovery('email', event.target.value)}
                    autoComplete="email"
                    placeholder="ban@example.com"
                  />
                </span>
                {recoveryErrors.email && <small className="hl-auth-error">{recoveryErrors.email}</small>}
              </label>
              <label className="hl-auth-label hl-auth-verification-label">
                Mã xác nhận
                <span
                  className={`hl-auth-input hl-auth-verification-code ${recoveryErrors.otp ? 'has-error' : ''}`}
                >
                  <LockKeyhole size={19} />
                  <input
                    placeholder="Nhập mã xác nhận"
                    value={recoveryForm.otp}
                    onChange={(event) => updateRecovery('otp', event.target.value)}
                    autoComplete="one-time-code"
                    aria-label="Mã xác nhận đặt lại mật khẩu"
                  />
                </span>
                {recoveryErrors.otp && (
                  <small className="hl-auth-error">{recoveryErrors.otp}</small>
                )}
              </label>
              <div className="hl-auth-verification-resend">
                <span>Chưa nhận được mã?</span>
                <button
                  type="button"
                  onClick={resendResetOtp}
                  disabled={recoveryLoading || resendCountdown > 0}
                >
                  {resendCountdown > 0 ? `Gửi lại sau ${resendCountdownLabel}` : 'Gửi lại mã'}
                </button>
              </div>
              <label className="hl-auth-label">
                Mật khẩu mới
                <span className={`hl-auth-input ${recoveryErrors.password ? 'has-error' : ''}`}>
                  <LockKeyhole size={19} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu mới"
                    value={recoveryForm.password}
                    onChange={(event) => updateRecovery('password', event.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="hl-auth-eye"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </span>
                {recoveryErrors.password ? (
                  <small className="hl-auth-error">{recoveryErrors.password}</small>
                ) : (
                  recoveryPasswordHelper.text && (
                    <small
                      className={`hl-auth-password-note ${
                        recoveryPasswordHelper.isError ? 'is-error' : ''
                      }`}
                    >
                      {recoveryPasswordHelper.text}
                    </small>
                  )
                )}
              </label>
              <label className="hl-auth-label">
                Xác nhận mật khẩu mới
                <span
                  className={`hl-auth-input ${recoveryErrors.confirmPassword ? 'has-error' : ''}`}
                >
                  <LockKeyhole size={19} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập lại mật khẩu mới"
                    value={recoveryForm.confirmPassword}
                    onChange={(event) => updateRecovery('confirmPassword', event.target.value)}
                    autoComplete="new-password"
                  />
                </span>
                {recoveryErrors.confirmPassword && (
                  <small className="hl-auth-error">{recoveryErrors.confirmPassword}</small>
                )}
              </label>
            </>
          )}
        </div>

        <div className="hl-auth-recovery-actions">
          <button
            type="button"
            className="hl-auth-submit"
            onClick={handleRecoverySubmit}
            disabled={recoveryLoading}
          >
            {buttonLabel}
          </button>
          <button
            type="button"
            className="hl-auth-recovery-back"
            onClick={backToLogin}
            disabled={recoveryLoading}
          >
            <ArrowLeft size={15} />
            Quay lại đăng nhập
          </button>
        </div>
      </div>
    )
  }

  const renderEmailVerification = () => (
    <div className={`hl-auth-recovery ${verificationLoading ? 'is-loading' : ''}`}>
      <div className="hl-auth-heading hl-auth-heading--compact">
        <h1>Xác thực email</h1>
        <p>
          Mã đã gửi tới <strong>{currentVerificationEmail || 'email của bạn'}</strong>.
        </p>
      </div>

      <div className="hl-auth-step">
        {!verificationEmail && (
          <label className="hl-auth-label">
            Email
            <span className="hl-auth-input">
              <Mail size={19} />
              <input
                type="email"
                value={verificationInputEmail}
                onChange={(event) => {
                  setVerificationInputEmail(event.target.value)
                  setPendingAuthEmail('verification', event.target.value)
                }}
                autoComplete="email"
                placeholder="ban@example.com"
              />
            </span>
          </label>
        )}
        <label className="hl-auth-label hl-auth-verification-label">
          Mã xác thực
          <span
            className={`hl-auth-input hl-auth-verification-code ${verificationError ? 'has-error' : ''}`}
          >
            <LockKeyhole size={19} />
            <input
              placeholder="Nhập mã xác nhận"
              value={verificationCode}
              onChange={(event) => {
                setVerificationCode(event.target.value)
                setVerificationError('')
                setVerificationSuccess('')
              }}
              autoComplete="one-time-code"
              aria-label="Mã xác nhận tài khoản"
            />
          </span>
          {verificationError && <small className="hl-auth-error">{verificationError}</small>}
        </label>
      </div>

      <div className="hl-auth-verification-resend">
        <span>Chưa nhận được mã?</span>
        <button
          type="button"
          onClick={handleVerificationResend}
          disabled={verificationLoading || verificationCountdown > 0}
          title={
            verificationCountdown > 0
              ? `Có thể gửi lại sau ${verificationCountdownLabel}`
              : undefined
          }
        >
          {verificationLoading
            ? 'Đang gửi...'
            : verificationCountdown > 0
              ? `Gửi lại sau ${verificationCountdownLabel}`
              : 'Gửi lại mã'}
        </button>
      </div>

      <div className="hl-auth-recovery-actions">
        <button
          type="button"
          className="hl-auth-submit"
          onClick={submitVerification}
          disabled={verificationLoading || Boolean(verificationSuccess)}
        >
          {verificationLoading ? 'Đang xác nhận...' : 'Xác nhận tài khoản'}
        </button>
        <button
          type="button"
          className="hl-auth-recovery-back"
          onClick={backToLogin}
          disabled={verificationLoading}
        >
          <ArrowLeft size={15} />
          Quay lại đăng nhập
        </button>
      </div>
    </div>
  )

  return (
    <BrandAuthShell
      onBack={onBack}
      className={`${isSignup ? 'is-signup' : ''} ${isEmailVerification ? 'is-verification' : ''} ${isRecovery ? 'is-recovery' : ''}`}
    >
      {isEmailVerification ? (
        renderEmailVerification()
      ) : isRecovery ? (
        renderRecoveryStep()
      ) : (
        <div className="hl-auth-swap">
          <div className="hl-auth-heading">
            <h1>{isSignup ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
          </div>
          {/* Signup pairs its fields two per row on wider screens so the whole form fits without scrolling. */}
          <form
            ref={formRef}
            noValidate
            className={
              isSignup
                ? 'grid grid-cols-2 gap-x-4 max-[560px]:grid-cols-1 [&>:not(.hl-auth-label)]:col-span-full'
                : undefined
            }
            onSubmit={(event) => {
              event.preventDefault()
              if (isSignup) void submitRegister()
              else void submitLogin()
            }}
            aria-busy={isSignup ? registerLoading : loginLoading}
          >
            {isSignup && (
              <label className="hl-auth-label">
                Họ
                <span className={`hl-auth-input ${registerErrors.lastName ? 'has-error' : ''}`}>
                  <NotebookPen size={19} />
                  <input
                    type="text"
                    placeholder="Nguyễn"
                    value={signupForm.lastName}
                    onChange={(event) => updateSignup('lastName', event.target.value)}
                    autoComplete="family-name"
                  />
                </span>
                {registerErrors.lastName && (
                  <small className="hl-auth-error">{registerErrors.lastName}</small>
                )}
              </label>
            )}
            {isSignup && (
              <label className="hl-auth-label">
                Tên
                <span className={`hl-auth-input ${registerErrors.firstName ? 'has-error' : ''}`}>
                  <NotebookPen size={19} />
                  <input
                    type="text"
                    placeholder="An"
                    value={signupForm.firstName}
                    onChange={(event) => updateSignup('firstName', event.target.value)}
                    autoComplete="given-name"
                  />
                </span>
                {registerErrors.firstName && (
                  <small className="hl-auth-error">{registerErrors.firstName}</small>
                )}
              </label>
            )}
            <label className="hl-auth-label">
              Email
              <span
                className={`hl-auth-input ${
                  isSignup
                    ? registerErrors.email
                      ? 'has-error'
                      : ''
                    : loginErrors.email
                      ? 'has-error'
                      : ''
                }`}
              >
                <Mail size={19} />
                <input
                  type="email"
                  data-auth-field="email"
                  placeholder="ban@example.com"
                  aria-invalid={Boolean(isSignup ? registerErrors.email : loginErrors.email)}
                  aria-describedby={
                    (isSignup ? registerErrors.email : loginErrors.email)
                      ? 'learner-email-error'
                      : undefined
                  }
                  value={authEmail}
                  onChange={(event) => {
                    setAuthEmail(event.target.value)
                    setLoginError('')
                    setLoginErrors((current) => ({ ...current, email: '' }))
                    setRegisterErrors((current) => ({ ...current, email: '', general: '' }))
                    setRegisterSuccess('')
                  }}
                  autoComplete="email"
                />
              </span>
              {isSignup && registerErrors.email && (
                <small className="hl-auth-error" id="learner-email-error">
                  {registerErrors.email}
                </small>
              )}
              {!isSignup && loginErrors.email && (
                <small className="hl-auth-error" id="learner-email-error">
                  {loginErrors.email}
                </small>
              )}
            </label>
            {isSignup && (
              <label className="hl-auth-label">
                Số điện thoại
                <span className={`hl-auth-input ${registerErrors.phone ? 'has-error' : ''}`}>
                  <NotebookPen size={19} />
                  <input
                    type="tel"
                    placeholder="0901234567"
                    value={signupForm.phone}
                    onChange={(event) => updateSignup('phone', event.target.value)}
                    autoComplete="tel"
                  />
                </span>
                {registerErrors.phone && (
                  <small className="hl-auth-error">{registerErrors.phone}</small>
                )}
              </label>
            )}
            <label className="hl-auth-label">
              Mật khẩu
              <span
                className={`hl-auth-input ${
                  isSignup
                    ? registerErrors.password
                      ? 'has-error'
                      : ''
                    : loginErrors.password
                      ? 'has-error'
                      : ''
                }`}
              >
                <LockKeyhole size={19} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  data-auth-field="password"
                  placeholder="Nhập mật khẩu"
                  aria-invalid={Boolean(isSignup ? registerErrors.password : loginErrors.password)}
                  aria-describedby={
                    (isSignup ? registerErrors.password : loginErrors.password)
                      ? 'learner-password-error'
                      : isSignup && passwordHelper.text
                        ? 'learner-password-note'
                        : undefined
                  }
                  value={authPassword}
                  onChange={(event) => {
                    setAuthPassword(event.target.value)
                    setLoginError('')
                    setLoginErrors((current) => ({ ...current, password: '' }))
                    setRegisterErrors((current) => ({
                      ...current,
                      password: '',
                      confirmPassword: '',
                      general: '',
                    }))
                    setRegisterSuccess('')
                  }}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="hl-auth-eye"
                  data-auth-field="password"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </span>
              {isSignup && registerErrors.password && (
                <small className="hl-auth-error" id="learner-password-error">
                  {registerErrors.password}
                </small>
              )}
              {!isSignup && loginErrors.password && (
                <small className="hl-auth-error" id="learner-password-error">
                  {loginErrors.password}
                </small>
              )}
            </label>
            {isSignup && (
              <label className="hl-auth-label">
                Xác nhận mật khẩu
                <span
                  className={`hl-auth-input ${registerErrors.confirmPassword ? 'has-error' : ''}`}
                >
                  <LockKeyhole size={19} />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Nhập lại mật khẩu"
                    value={signupForm.confirmPassword}
                    onChange={(event) => updateSignup('confirmPassword', event.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="hl-auth-eye"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </span>
                {registerErrors.confirmPassword && (
                  <small className="hl-auth-error">{registerErrors.confirmPassword}</small>
                )}
              </label>
            )}
            {isSignup && !registerErrors.password && passwordHelper.text && (
              <small
                id="learner-password-note"
                className={`hl-auth-password-note mt-2! ${passwordHelper.isError ? 'is-error' : ''}`}
              >
                {passwordHelper.text}
              </small>
            )}
            {!isSignup && loginError && (
              <small className="hl-auth-error" role="alert">
                {loginError}
              </small>
            )}
            {!isSignup && inactiveAccount && (
              <button type="button" className="hl-auth-forgot" disabled={loginLoading} onClick={async () => {
                setLoginLoading(true)
                try {
                  const email = authEmail.trim()
                  await resendOtp({ email })
                  setPendingAuthEmail('verification', email)
                  setVerificationInputEmail(email)
                  switchMode('verify-email')
                } catch (error) { setLoginError(getErrorMessage(error)) }
                finally { setLoginLoading(false) }
              }}>Xác nhận email</button>
            )}
            {isSignup && registerSuccess && (
              <div className="hl-auth-success" role="status">
                {registerSuccess}
              </div>
            )}
            {isSignup && registerErrors.general && (
              <small className="hl-auth-error">{registerErrors.general}</small>
            )}
            {!isSignup && (
              <button type="button" className="hl-auth-forgot" onClick={openRecovery}>
                Quên mật khẩu?
              </button>
            )}
            <button
              type="submit"
              className="hl-auth-submit"
              disabled={isSignup ? registerLoading : loginLoading}
            >
              {isSignup
                ? registerLoading
                  ? 'Đang đăng ký...'
                  : 'Đăng ký ngay'
                : loginLoading
                  ? 'Đang đăng nhập...'
                  : 'Đăng nhập'}
            </button>
          </form>
          <div className="hl-auth-divider" aria-hidden="true">
            <span />
            hoặc
            <span />
          </div>
          <GoogleSignInButton
            isSignup={isSignup}
            disabled={googleLoading || loginLoading || registerLoading}
            onCredential={handleGoogleCredential}
          />
          {googleError && (
            <small className="hl-auth-error" role="alert">
              {googleError}
            </small>
          )}
          <p className="hl-auth-switch">
            {isSignup ? 'Bạn đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <button type="button" onClick={toggleSignup}>
              {isSignup ? 'Đăng nhập' : 'Đăng ký'}
            </button>
          </p>
          {import.meta.env.DEV && !isSignup && (
            <DevQuickLogin
              accounts={DEV_LEARNERS}
              disabled={loginLoading}
              onSelect={(account) => {
                setAuthEmail(account.email)
                setAuthPassword(DEV_PASSWORD)
                void submitLogin({ email: account.email, password: DEV_PASSWORD })
              }}
            />
          )}
        </div>
      )}
    </BrandAuthShell>
  )
}

export default AuthPage

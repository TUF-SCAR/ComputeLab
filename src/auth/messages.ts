export function authMessage(error: unknown) {
  const details =
    error && typeof error === 'object'
      ? (error as { code?: string; name?: string; status?: number })
      : {}
  switch (details.code) {
    case 'invalid_credentials':
      return 'Email or password is incorrect.'
    case 'email_not_confirmed':
      return 'Confirm your email before signing in.'
    case 'weak_password':
      return 'Choose a stronger password that meets the account requirements.'
    case 'same_password':
      return 'Choose a password different from your current password.'
    case 'invalid_current_password':
      return 'Your current password is incorrect.'
    case 'reauthentication_needed':
      return 'Sign in again, then retry the password change.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Wait a while and try again.'
    case 'email_address_not_authorized':
      return 'Email delivery is unavailable for this address. Contact the project team.'
    case 'signup_disabled':
      return 'Registration is currently unavailable.'
  }
  if (details.status === 429) return 'Too many attempts. Wait a while and try again.'
  if (
    details.name === 'TypeError' ||
    details.name === 'TimeoutError' ||
    details.name === 'AuthRetryableFetchError'
  )
    return 'Could not reach the account service. Check your connection and try again.'
  return 'The account service could not complete that request. Please try again.'
}

export const accountUnavailable =
  'The account service is unavailable. You can still browse the laboratories.'
export const verificationSent =
  'If this address can register, a confirmation link will arrive by email. Open it in this browser.'
export const recoverySent =
  'If an account exists for this address, a reset link will arrive by email. Open it in this browser.'

export function safeReturnTo(value: unknown) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  )
    return '/dashboard'
  const parsed = new URL(value, 'https://computelab.test')
  return ['/dashboard', '/saved-experiments', '/profile', '/settings'].includes(parsed.pathname)
    ? parsed.pathname + parsed.search
    : '/dashboard'
}

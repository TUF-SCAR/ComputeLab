import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { Button, Card, Field, Loading, Notice, PageHeading } from '../shared/ui'
import { useAuth } from './context'
import {
  accountUnavailable,
  authMessage,
  recoverySent,
  safeReturnTo,
  verificationSent,
} from './messages'

export function Protected() {
  const { session, status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <Loading>Restoring your session…</Loading>
  if (status === 'unavailable')
    return (
      <>
        <PageHeading title="Account unavailable" />
        <Notice error>{accountUnavailable}</Notice>
      </>
    )
  if (!session)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet key={session.user.id} />
}

type Mode = 'login' | 'registration' | 'recovery'
const titles = {
  login: 'Sign in',
  registration: 'Create an account',
  recovery: 'Recover your password',
}

export function AuthForm({ mode }: { mode: Mode }) {
  const { client, session, status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const returnTo = safeReturnTo(location.state?.from)

  if (mode !== 'recovery' && session) return <Navigate to={returnTo} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || busy) return
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password') ?? '')
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'recovery') {
        const result = await client.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('/reset-password', locationOrigin()).href,
        })
        if (result.error) throw result.error
        setNotice(recoverySent)
      } else if (mode === 'registration') {
        const result = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: new URL('/auth/confirm', locationOrigin()).href },
        })
        if (result.error?.code === 'user_already_exists') {
          setNotice(verificationSent)
        } else if (result.error) {
          throw result.error
        } else if (result.data.session) {
          navigate('/dashboard', { replace: true })
        } else {
          setNotice(verificationSent)
        }
      } else {
        const { error: failure } = await client.auth.signInWithPassword({ email, password })
        if (failure) throw failure
        navigate(returnTo, { replace: true })
      }
    } catch (failure) {
      setError(authMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={titles[mode]}>
      {status === 'unavailable' && <Notice error>{accountUnavailable}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}
      <form onSubmit={submit} className="form-stack">
        <Field
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
        {mode !== 'recovery' && (
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={mode === 'registration' ? 8 : undefined}
            required
          />
        )}
        {mode === 'registration' && <p className="field-help">Use at least 8 characters.</p>}
        <Button type="submit" disabled={!client || busy}>
          {busy
            ? 'Please wait…'
            : { login: 'Sign in', registration: 'Create account', recovery: 'Send reset link' }[
                mode
              ]}
        </Button>
      </form>
      <div className="form-links">
        {mode !== 'login' && <Link to="/login">Back to sign in</Link>}
        {mode === 'login' && (
          <>
            <Link to="/register">Create an account</Link>
            <Link to="/forgot-password">Forgot password?</Link>
          </>
        )}
      </div>
    </AuthLayout>
  )
}

function locationOrigin() {
  return window.location.origin
}

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="narrow">
      <PageHeading title={title} />
      <Card className="form-stack">{children}</Card>
    </div>
  )
}

export function ConfirmEmail() {
  const { session, status } = useAuth()
  const { search, hash } = useLocation()
  const failed = [search.slice(1), hash.slice(1)].some(
    (value) =>
      new URLSearchParams(value).has('error') || new URLSearchParams(value).has('error_code'),
  )
  if (status === 'loading') return <Loading>Checking confirmation…</Loading>
  return (
    <AuthLayout title="Email confirmation">
      {status === 'unavailable' ? (
        <Notice error>{accountUnavailable}</Notice>
      ) : session && !failed && !new URLSearchParams(window.location.search).has('code') ? (
        <Notice>You are signed in.</Notice>
      ) : (
        <Notice error>
          This link could not be verified. Open the latest confirmation link in the browser where
          you registered.
        </Notice>
      )}
      <Link to={session ? '/dashboard' : '/login'}>
        {session ? 'Go to dashboard' : 'Go to sign in'}
      </Link>
    </AuthLayout>
  )
}

export function PasswordForm({ recovery = false }: { recovery?: boolean }) {
  const { client } = useAuth()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const password = String(fields.get('new-password'))
    setNotice('')
    setError('')
    if (password !== fields.get('confirm-password')) {
      setError('The new passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const result = await client.auth.updateUser(
        recovery
          ? { password }
          : {
              password,
              current_password: String(fields.get('current-password')),
            },
      )
      if (result.error) throw result.error
      form.reset()
      setNotice('Your password was updated.')
    } catch (failure) {
      setError(authMessage(failure))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="form-stack" onSubmit={submit}>
      {notice && (
        <Notice>
          {notice}
          {recovery && (
            <>
              {' '}
              <Link to="/dashboard">Go to dashboard</Link>.
            </>
          )}
        </Notice>
      )}
      {error && <Notice error>{error}</Notice>}
      {!recovery && (
        <Field
          label="Current password"
          name="current-password"
          type="password"
          autoComplete="current-password"
          required
        />
      )}
      <Field
        label="New password"
        name="new-password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Field
        label="Confirm new password"
        name="confirm-password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Button type="submit" disabled={busy || (recovery && Boolean(notice))}>
        {busy ? 'Saving…' : 'Update password'}
      </Button>
    </form>
  )
}

export function ResetPassword() {
  const { status, session, recovery } = useAuth()
  if (status === 'loading') return <Loading>Checking recovery link…</Loading>
  return (
    <AuthLayout title="Set a new password">
      {status === 'unavailable' ? (
        <Notice error>{accountUnavailable}</Notice>
      ) : (
        <>
          {session && recovery ? (
            <PasswordForm recovery />
          ) : (
            <>
              <Notice error>
                This recovery link is missing or expired. Request a new link and open it in this
                browser.
              </Notice>
              <Link to="/forgot-password">Request a new link</Link>
            </>
          )}
        </>
      )}
    </AuthLayout>
  )
}

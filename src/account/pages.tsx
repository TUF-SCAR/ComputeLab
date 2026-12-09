import { useState } from 'react'
import type { FormEvent } from 'react'
import { Info } from 'lucide-react'
import { useNavigate } from 'react-router'
import { getTheme, isTheme, setTheme, themes } from '../app/theme'
import { useAuth } from '../auth/context'
import { authMessage } from '../auth/messages'
import { PasswordForm } from '../auth/pages'
import {
  Action,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Loading,
  Notice,
  PageHeading,
  Tooltip,
} from '../shared/ui'
import { useAccountQuery } from './query'
import type { AccountClient } from './query'

async function readProfile(client: AccountClient, userId: string, signal: AbortSignal) {
  const { data, error } = await client
    .from('profiles')
    .select('display_name')
    .eq('user_id', userId)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  return data?.display_name ?? ''
}

export function ProfilePage() {
  const { client, session } = useAuth()
  const profile = useAccountQuery(readProfile)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !session || busy) return
    const name = String(new FormData(event.currentTarget).get('display-name')).trim()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: failure } = await client
        .from('profiles')
        .upsert({ user_id: session.user.id, display_name: name })
      if (failure) throw failure
      setNotice('Profile saved.')
    } catch {
      setError('Your profile could not be saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    if (!client || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: failure } = await client.auth.signOut({ scope: 'local' })
      if (failure) throw failure
      navigate('/', { replace: true })
    } catch (failure) {
      setError(authMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <PageHeading title="Profile" />
      <Card className="form-stack">
        <div>
          <h2>Account email</h2>
          <p className="break-all">{session?.user.email}</p>
        </div>
        {profile.loading && <Loading>Loading profile…</Loading>}
        {profile.error && (
          <>
            <Notice error>Your profile could not be loaded.</Notice>
            <Button className="secondary" onClick={profile.retry}>
              Try again
            </Button>
          </>
        )}
        {profile.data !== undefined && (
          <form className="form-stack" onSubmit={save}>
            <Field
              label="Display name"
              name="display-name"
              defaultValue={profile.data}
              maxLength={60}
              autoComplete="nickname"
            />
            <Button type="submit" disabled={busy}>
              {busy ? 'Please wait…' : 'Save profile'}
            </Button>
          </form>
        )}
        {error && <Notice error>{error}</Notice>}
        {notice && <Notice>{notice}</Notice>}
        <ConfirmDialog
          title="Sign out of this browser?"
          label="Sign out"
          onConfirm={() => {
            void logout()
          }}
        >
          You can sign in again to access your account.
        </ConfirmDialog>
      </Card>
    </div>
  )
}

async function readPreference(client: AccountClient, userId: string, signal: AbortSignal) {
  const { data, error } = await client
    .from('user_preferences')
    .select('theme')
    .eq('user_id', userId)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  return data?.theme ?? null
}

export function SettingsPage() {
  const { client, session, status } = useAuth()
  const accountTheme = useAccountQuery(readPreference)
  const [theme, setValue] = useState(getTheme)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function save() {
    if (busy) return
    setTheme(theme)
    setNotice('Theme saved on this browser.')
    setError('')
    if (!client || !session) return
    setBusy(true)
    try {
      const { error: failure } = await client
        .from('user_preferences')
        .upsert({ user_id: session.user.id, theme })
      if (failure) throw failure
      accountTheme.retry()
      setNotice('Theme saved on this browser and to your account.')
    } catch {
      setError('The theme could not be saved to your account. You can retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow form-stack">
      <PageHeading title="Settings" />
      <Card className="form-stack">
        <h2>
          Appearance{' '}
          <Tooltip label="System follows your device’s light or dark setting.">
            <Info size={16} aria-hidden="true" />
          </Tooltip>
        </h2>
        <label className="field">
          Theme
          <select
            value={theme}
            onChange={(event) => {
              if (isTheme(event.target.value)) {
                setValue(event.target.value)
                setNotice('')
                setError('')
              }
            }}
          >
            {themes.map((entry) => (
              <option key={entry} value={entry}>
                {entry[0]?.toUpperCase()}
                {entry.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <Button
          onClick={() => {
            void save()
          }}
          disabled={busy}
        >
          {busy ? 'Saving…' : 'Save theme'}
        </Button>
        {accountTheme.data && accountTheme.data !== getTheme() && (
          <Button
            className="secondary"
            onClick={() => {
              const saved = accountTheme.data
              if (saved) {
                setTheme(saved)
                setValue(saved)
                setNotice('Account theme applied to this browser.')
                setError('')
              }
            }}
          >
            Use saved account theme
          </Button>
        )}
        {accountTheme.error && (
          <Notice error>
            Could not load your account theme. Your device preference still works.
          </Notice>
        )}
        {error && <Notice error>{error}</Notice>}
        {notice && <Notice>{notice}</Notice>}
      </Card>
      <Card className="form-stack">
        <h2>Account security</h2>
        {status === 'loading' ? (
          <Loading>Checking account…</Loading>
        ) : session ? (
          <PasswordForm key={session.user.id} />
        ) : (
          <>
            <p>Sign in to change your password.</p>
            <Action to="/login" secondary>
              Sign in
            </Action>
          </>
        )}
      </Card>
    </div>
  )
}

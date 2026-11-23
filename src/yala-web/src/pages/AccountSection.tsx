import { useState, type FormEvent } from 'react'

import { authErrorMessage, useAuthStatus, useChangePassword, useLogout } from '../auth/hooks.ts'
import { passwordLength } from '../auth/validation.ts'
import { Alert } from '../components/Alert.tsx'
import { Button } from '../components/Button.tsx'
import { PasswordField } from '../components/PasswordField.tsx'
import { copy } from '../copy.ts'

export function AccountSection() {
  const status = useAuthStatus()
  const change = useChangePassword()
  const logout = useLogout()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [currentError, setCurrentError] = useState<string | null>(null)
  const [newError, setNewError] = useState<string | null>(null)
  const email = status.data?.email

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextCurrentError = currentPassword === '' ? copy.auth.currentPasswordRequired : null
    const nextNewError =
      passwordLength(newPassword, copy.auth.newPasswordRequired) ??
      (currentPassword === newPassword ? copy.auth.passwordUnchanged : null)
    setCurrentError(nextCurrentError)
    setNewError(nextNewError)
    if (nextCurrentError || nextNewError) {
      return
    }
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          setCurrentPassword('')
          setNewPassword('')
        },
      },
    )
  }

  return (
    <section id="account" aria-labelledby="account-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id="account-heading" className="text-h3 text-h-3">
          {copy.auth.account}
        </h2>
        <p className="text-small text-muted">{copy.auth.signedInAs}</p>
        {email ? <p className="break-words text-body text-ink">{email}</p> : null}
      </div>
      <form className="flex flex-col gap-6" noValidate onSubmit={onSubmit}>
        <h3 className="text-h3 text-h-3">{copy.auth.changePassword}</h3>
        {change.isSuccess ? <Alert tone="success">{copy.auth.passwordUpdated}</Alert> : null}
        {change.error ? <Alert tone="danger">{authErrorMessage(change.error)}</Alert> : null}
        <PasswordField
          label={copy.auth.currentPassword}
          name="current-password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={setCurrentPassword}
          error={currentError}
        />
        <PasswordField
          label={copy.auth.newPassword}
          name="new-password"
          autoComplete="new-password"
          value={newPassword}
          onChange={setNewPassword}
          error={newError}
          hint={copy.auth.passwordHint}
        />
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={change.isPending}>
          {copy.auth.changePassword}
        </Button>
      </form>
      <Button variant="quiet" size="comfort" onClick={() => logout.mutate()} disabled={logout.isPending}>
        {copy.auth.signOut}
      </Button>
    </section>
  )
}

import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'

import { ApiError } from '../api/errors.ts'
import { authErrorMessage, useResetPassword } from '../auth/hooks.ts'
import { passwordLength } from '../auth/validation.ts'
import { Alert } from '../components/Alert.tsx'
import { AuthLayout } from '../components/AuthLayout.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { PasswordField } from '../components/PasswordField.tsx'
import { copy } from '../copy.ts'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const reset = useResetPassword()
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const invalidToken = token === '' || (reset.error instanceof ApiError && reset.error.code === 'invalid_reset_token')

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextPasswordError = passwordLength(password, copy.auth.newPasswordRequired)
    setPasswordError(nextPasswordError)
    if (nextPasswordError || token === '') {
      return
    }
    reset.mutate({ token, newPassword: password })
  }

  if (reset.isSuccess) {
    return (
      <AuthLayout title={copy.auth.resetTitle}>
        <Alert tone="success">{copy.auth.resetSuccess}</Alert>
        <ButtonLink to="/login" className="w-full">
          {copy.auth.signIn}
        </ButtonLink>
      </AuthLayout>
    )
  }

  if (invalidToken) {
    return (
      <AuthLayout title={copy.auth.resetTitle}>
        <Alert tone="danger">
          {reset.error instanceof ApiError ? reset.error.message : copy.auth.resetInvalid}
        </Alert>
        <ButtonLink to="/forgot-password" className="w-full">
          {copy.auth.requestNew}
        </ButtonLink>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={copy.auth.resetTitle}>
      <form className="flex flex-col gap-6" noValidate onSubmit={onSubmit}>
        {reset.error ? <Alert tone="danger">{authErrorMessage(reset.error)}</Alert> : null}
        <PasswordField
          label={copy.auth.newPassword}
          name="new-password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={passwordError}
          hint={copy.auth.passwordHint}
        />
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={reset.isPending}>
          {copy.auth.updatePassword}
        </Button>
      </form>
    </AuthLayout>
  )
}

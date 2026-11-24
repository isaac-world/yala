import { useState, type FormEvent } from 'react'

import { authErrorMessage, useAuthStatus, useRegister } from '../auth/hooks.ts'
import { emailFormat, passwordLength } from '../auth/validation.ts'
import { Alert } from '../components/Alert.tsx'
import { AuthLayout } from '../components/AuthLayout.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { PasswordField } from '../components/PasswordField.tsx'
import { TextField } from '../components/TextField.tsx'
import { TextLink } from '../components/TextLink.tsx'
import { copy } from '../copy.ts'

export function RegisterPage() {
  const status = useAuthStatus()
  const register = useRegister()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  if (status.data && !status.data.registrationOpen) {
    return (
      <AuthLayout title={copy.auth.registerTitle}>
        <p className="text-body text-ink">{copy.auth.registrationClosed}</p>
        <p className="text-body text-muted">{copy.auth.registrationClosedBody}</p>
        <ButtonLink to="/login" className="w-full">
          {copy.auth.signIn}
        </ButtonLink>
      </AuthLayout>
    )
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextEmailError = emailFormat(email)
    const nextPasswordError = passwordLength(password, copy.auth.passwordRequired)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    if (nextEmailError || nextPasswordError) {
      return
    }
    register.mutate({ email: email.trim(), password })
  }

  return (
    <AuthLayout title={copy.auth.registerTitle}>
      <form className="flex flex-col gap-6" noValidate onSubmit={onSubmit}>
        {register.error ? <Alert tone="danger">{authErrorMessage(register.error)}</Alert> : null}
        <TextField
          label={copy.auth.email}
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={emailError}
          required
        />
        <PasswordField
          label={copy.auth.password}
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={passwordError}
          hint={copy.auth.passwordHint}
        />
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={register.isPending}>
          {copy.auth.createAccount}
        </Button>
      </form>
      <TextLink to="/login">{copy.auth.haveAccount}</TextLink>
    </AuthLayout>
  )
}

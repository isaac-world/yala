import { useState, type FormEvent } from 'react'

import { authErrorMessage, useAuthStatus, useLogin } from '../auth/hooks.ts'
import { emailRequired, passwordRequired } from '../auth/validation.ts'
import { Alert } from '../components/Alert.tsx'
import { AuthLayout } from '../components/AuthLayout.tsx'
import { Button } from '../components/Button.tsx'
import { PasswordField } from '../components/PasswordField.tsx'
import { TextField } from '../components/TextField.tsx'
import { TextLink } from '../components/TextLink.tsx'
import { copy } from '../copy.ts'

export function LoginPage() {
  const status = useAuthStatus()
  const login = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextEmailError = emailRequired(email)
    const nextPasswordError = passwordRequired(password)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    if (nextEmailError || nextPasswordError) {
      return
    }
    login.mutate({ email: email.trim(), password })
  }

  return (
    <AuthLayout title={copy.auth.signInTitle}>
      <form className="flex flex-col gap-6" noValidate onSubmit={onSubmit}>
        {login.error ? <Alert tone="danger">{authErrorMessage(login.error)}</Alert> : null}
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
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={passwordError}
        />
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={login.isPending}>
          {copy.auth.signIn}
        </Button>
      </form>
      <div className="flex flex-col items-start">
        <TextLink to="/forgot-password">{copy.auth.forgot}</TextLink>
        {status.data?.registrationOpen ? <TextLink to="/register">{copy.auth.createAccount}</TextLink> : null}
      </div>
    </AuthLayout>
  )
}

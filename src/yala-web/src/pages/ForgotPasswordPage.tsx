import { useState, type FormEvent } from 'react'

import { authErrorMessage, useForgotPassword } from '../auth/hooks.ts'
import { emailRequired } from '../auth/validation.ts'
import { Alert } from '../components/Alert.tsx'
import { AuthLayout } from '../components/AuthLayout.tsx'
import { Button } from '../components/Button.tsx'
import { ButtonLink } from '../components/ButtonLink.tsx'
import { TextField } from '../components/TextField.tsx'
import { copy } from '../copy.ts'

export function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextEmailError = emailRequired(email)
    setEmailError(nextEmailError)
    if (nextEmailError) {
      return
    }
    forgot.mutate(email.trim())
  }

  if (forgot.isSuccess) {
    return (
      <AuthLayout title={copy.auth.forgotTitle}>
        <Alert tone="success">{copy.auth.forgotSent}</Alert>
        <ButtonLink to="/login" className="w-full">
          {copy.auth.signIn}
        </ButtonLink>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={copy.auth.forgotTitle}>
      <p className="text-body text-muted">{copy.auth.forgotBody}</p>
      <form className="flex flex-col gap-6" noValidate onSubmit={onSubmit}>
        {forgot.error ? <Alert tone="danger">{authErrorMessage(forgot.error)}</Alert> : null}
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
        <Button type="submit" variant="primary" size="comfort" className="w-full" disabled={forgot.isPending}>
          {copy.auth.sendLink}
        </Button>
      </form>
    </AuthLayout>
  )
}

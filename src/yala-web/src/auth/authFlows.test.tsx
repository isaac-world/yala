import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { App } from '../App.tsx'
import { refreshTokenStorageKey } from '../api/storage.ts'
import { copy } from '../copy.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function accessToken(email: string) {
  const payload = btoa(JSON.stringify({ email }))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  return `header.${payload}.sig`
}

type Call = {
  method: string
  path: string
  body: unknown
  authorization: string | null
}

function installFetch(
  routes: Record<string, Response | ((init?: RequestInit) => Response | Promise<Response>)>,
) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname
      const method = init?.method ?? 'GET'
      const authorization = new Headers(init?.headers).get('authorization')
      let body: unknown = null
      if (typeof init?.body === 'string' && init.body) {
        body = JSON.parse(init.body) as unknown
      }
      calls.push({ method, path, body, authorization })
      const route = routes[`${method} ${path}`]
      if (!route) {
        throw new Error(`Unhandled ${method} ${path}`)
      }
      return typeof route === 'function' ? route(init) : route
    }),
  )
  return calls
}

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

function anonymousStatus(registrationOpen: boolean) {
  return json({ authenticated: false, email: null, registrationOpen })
}

const calendarTrackId = '11111111-1111-7111-8111-111111111111'

function calendarRoutes(): Record<string, () => Response> {
  return {
    'GET /api/v1/tracks': () =>
      json([
        {
          id: calendarTrackId,
          name: 'My Track',
          position: 0,
          isDefault: true,
          logTypeCount: 1,
          entryCount: 0,
        },
      ]),
    [`GET /api/v1/tracks/${calendarTrackId}/log-types`]: () =>
      json([
        {
          id: '33333333-3333-7333-8333-333333333333',
          trackId: calendarTrackId,
          name: 'Run',
          color: 'sage',
          iconKind: 'none',
          iconValue: null,
          position: 0,
          trackStreaks: true,
          entryCount: 0,
        },
      ]),
    'GET /api/v1/entries': () => json([]),
  }
}

test('signs in and shows the password when asked', async () => {
  let signedIn = false
  installFetch({
    'GET /api/v1/auth/status': () =>
      json({
        authenticated: signedIn,
        email: signedIn ? 'ada@example.com' : null,
        registrationOpen: true,
      }),
    'POST /api/v1/auth/login': () => {
      signedIn = true
      return json({
        accessToken: accessToken('ada@example.com'),
        refreshToken: 'refresh-2',
        expiresIn: 900,
      })
    },
    'GET /health': () => json({ status: 'ok' }),
    ...calendarRoutes(),
  })
  renderAt('/login')

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Create account' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Forgot password' })).toHaveAttribute('href', '/forgot-password')
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')

  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'Ada@Example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-horse' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('button', { name: 'Log today' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Account' }))
  expect(screen.getByRole('menu', { name: 'Account' })).toHaveTextContent('ada@example.com')
})

test('shows the server message when sign in fails', async () => {
  installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(true),
    'POST /api/v1/auth/login': () =>
      json({ error: 'invalid_credentials', message: 'The email or password is incorrect.' }, 401),
  })
  renderAt('/login')

  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ada@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.')
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})

test('hides registration when it is closed', async () => {
  installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(false),
  })
  renderAt('/register')

  expect(await screen.findByText('Registration is closed.')).toBeInTheDocument()
  expect(screen.getByText('Ask the person who runs this server for an account.')).toBeInTheDocument()
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }))

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Create account' })).not.toBeInTheDocument()
})

test('blocks a short password before registration', async () => {
  const calls = installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(true),
  })
  renderAt('/register')

  expect(await screen.findByText('Use 8 to 128 characters.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

  expect(screen.getByText('Password must be 8 to 128 characters.')).toBeInTheDocument()
  expect(calls.some((call) => call.path === '/api/v1/auth/register')).toBe(false)
})

test('forgot password shows the same confirmation for a known or unknown email', async () => {
  const calls = installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(true),
    'POST /api/v1/auth/password/forgot': () => new Response(null, { status: 204 }),
  })
  renderAt('/forgot-password')

  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'missing@example.com' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

  expect(await screen.findByText(copy.auth.forgotSent)).toBeInTheDocument()
  expect(calls.find((call) => call.path === '/api/v1/auth/password/forgot')?.body).toEqual({
    email: 'missing@example.com',
  })
  expect(screen.queryByText(/not found|no account/i)).not.toBeInTheDocument()
})

test('forgot password shows a server error instead of the confirmation', async () => {
  installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(true),
    'POST /api/v1/auth/password/forgot': () =>
      json(
        {
          error: 'email_not_configured',
          message: 'Password reset email is unavailable because SMTP is not configured.',
        },
        503,
      ),
  })
  renderAt('/forgot-password')

  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'ada@example.com' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('SMTP is not configured')
  expect(screen.queryByText(copy.auth.forgotSent)).not.toBeInTheDocument()
})

test('reset password explains a missing or used token', async () => {
  installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(true),
    'POST /api/v1/auth/password/reset': () =>
      json(
        { error: 'invalid_reset_token', message: 'This reset link is invalid or has expired.' },
        422,
      ),
  })
  const view = renderAt('/reset-password')

  expect(await screen.findByRole('alert')).toHaveTextContent('This reset link is invalid or has expired.')
  expect(screen.getByRole('link', { name: 'Request a new reset link' })).toHaveAttribute(
    'href',
    '/forgot-password',
  )

  view.unmount()
  renderAt('/reset-password?token=used-token')
  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'new-password-1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

  expect(await screen.findByRole('link', { name: 'Request a new reset link' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('This reset link is invalid or has expired.')
})

test('reset password guides the person back to sign in', async () => {
  const calls = installFetch({
    'GET /api/v1/auth/status': () => anonymousStatus(true),
    'POST /api/v1/auth/password/reset': () => new Response(null, { status: 204 }),
  })
  renderAt('/reset-password?token=reset-token')

  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'new-password-1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

  expect(await screen.findByText('Your password is updated. Sign in with the new one.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  expect(calls.find((call) => call.path === '/api/v1/auth/password/reset')?.body).toEqual({
    token: 'reset-token',
    newPassword: 'new-password-1',
  })
})

test('changes the password and signs out from settings', async () => {
  localStorage.setItem(refreshTokenStorageKey, 'stored-refresh')
  const calls = installFetch({
    'POST /api/v1/auth/refresh': () =>
      json({
        accessToken: accessToken('ada@example.com'),
        refreshToken: 'fresh-refresh',
        expiresIn: 900,
      }),
    'GET /api/v1/auth/status': () =>
      json({ authenticated: true, email: 'ada@example.com', registrationOpen: true }),
    'GET /health': () => json({ status: 'ok' }),
    'POST /api/v1/auth/password': () =>
      json({
        accessToken: accessToken('ada@example.com'),
        refreshToken: 'rotated-refresh',
        expiresIn: 900,
      }),
    'POST /api/v1/auth/logout': () => new Response(null, { status: 204 }),
    'GET /api/v1/tracks': () =>
      json([
        {
          id: calendarTrackId,
          name: 'My Track',
          position: 0,
          isDefault: true,
          logTypeCount: 0,
          entryCount: 0,
        },
      ]),
  })
  renderAt('/settings')

  const account = await screen.findByRole('region', { name: 'Account' })
  expect(within(account).getByText('ada@example.com')).toBeInTheDocument()
  fireEvent.change(within(account).getByLabelText('Current password'), { target: { value: 'correct-horse' } })
  fireEvent.change(within(account).getByLabelText('New password'), { target: { value: 'new-password-1' } })
  fireEvent.click(within(account).getByRole('button', { name: 'Change password' }))

  expect(await within(account).findByText('Password updated. Other devices were signed out.')).toBeInTheDocument()
  expect(localStorage.getItem(refreshTokenStorageKey)).toBe('rotated-refresh')
  expect(within(account).getByText('ada@example.com')).toBeInTheDocument()
  const passwordCall = calls.find((call) => call.path === '/api/v1/auth/password')
  expect(passwordCall?.authorization).toMatch(/^Bearer /)
  expect(passwordCall?.body).toEqual({ currentPassword: 'correct-horse', newPassword: 'new-password-1' })

  expect(within(account).queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  const accountButton = screen.getByRole('button', { name: 'Account' })
  fireEvent.click(accountButton)
  const menu = screen.getByRole('menu', { name: 'Account' })
  expect(within(menu).getByText('ada@example.com')).toBeInTheDocument()
  expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  fireEvent.keyDown(menu, { key: 'Escape' })
  expect(screen.queryByRole('menu', { name: 'Account' })).not.toBeInTheDocument()
  expect(accountButton).toHaveFocus()
  fireEvent.click(accountButton)
  fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(localStorage.getItem(refreshTokenStorageKey)).toBeNull()
  expect(calls.some((call) => call.method === 'POST' && call.path === '/api/v1/auth/logout')).toBe(true)
})

test('returns to settings after a signed-out visit', async () => {
  let signedIn = false
  installFetch({
    'GET /api/v1/auth/status': () =>
      json({
        authenticated: signedIn,
        email: signedIn ? 'ada@example.com' : null,
        registrationOpen: false,
      }),
    'POST /api/v1/auth/login': () => {
      signedIn = true
      return json({
        accessToken: accessToken('ada@example.com'),
        refreshToken: 'refresh-2',
        expiresIn: 900,
      })
    },
    'GET /health': () => json({ status: 'ok' }),
    'GET /api/v1/tracks': () =>
      json([
        {
          id: calendarTrackId,
          name: 'My Track',
          position: 0,
          isDefault: true,
          logTypeCount: 0,
          entryCount: 0,
        },
      ]),
  })
  renderAt('/settings')

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-horse' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
})

test('opens the calendar when a signed-in person visits login', async () => {
  localStorage.setItem(refreshTokenStorageKey, 'stored-refresh')
  installFetch({
    'POST /api/v1/auth/refresh': () =>
      json({
        accessToken: accessToken('ada@example.com'),
        refreshToken: 'fresh-refresh',
        expiresIn: 900,
      }),
    'GET /api/v1/auth/status': () =>
      json({ authenticated: true, email: 'ada@example.com', registrationOpen: true }),
    'GET /health': () => json({ status: 'ok' }),
    ...calendarRoutes(),
  })
  renderAt('/login')

  expect(await screen.findByRole('button', { name: 'Log today' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()
})

test('does not flash sign-in while a stored session is restoring', async () => {
  localStorage.setItem(refreshTokenStorageKey, 'stored-refresh')
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  installFetch({
    'POST /api/v1/auth/refresh': async () => {
      await gate
      return json({
        accessToken: accessToken('ada@example.com'),
        refreshToken: 'fresh-refresh',
        expiresIn: 900,
      })
    },
    'GET /api/v1/auth/status': () =>
      json({ authenticated: true, email: 'ada@example.com', registrationOpen: true }),
    'GET /health': () => json({ status: 'ok' }),
    ...calendarRoutes(),
  })
  renderAt('/')

  expect(screen.getByRole('status')).toHaveTextContent('Loading your session')
  expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()
  release()
  expect(await screen.findByRole('button', { name: 'Log today' })).toBeInTheDocument()
})

test('explains when the server cannot be reached', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  renderAt('/login')

  expect(await screen.findByRole('heading', { name: "Can't reach Yala" })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()
})

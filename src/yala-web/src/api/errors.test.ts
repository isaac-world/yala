import { expect, test } from 'vitest'

import { copy } from '../copy.ts'
import { messageFromErrorBody, toApiError } from './errors.ts'

test('maps a validation problem to the field messages', () => {
  const mapped = messageFromErrorBody(400, {
    type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
    title: 'One or more validation errors occurred.',
    status: 400,
    errors: {
      password: ['Password must be 8 to 128 characters.'],
      email: ['Email is required.'],
    },
  })

  expect(mapped).toEqual({
    message: 'Password must be 8 to 128 characters. Email is required.',
    code: 'validation',
  })
})

test('maps an API error and a rate limit', () => {
  expect(
    messageFromErrorBody(401, {
      error: 'invalid_credentials',
      message: 'The email or password is incorrect.',
    }),
  ).toEqual({
    message: 'The email or password is incorrect.',
    code: 'invalid_credentials',
  })

  expect(
    messageFromErrorBody(429, {
      error: 'rate_limited',
      message: 'Too many attempts. Try again later.',
    }),
  ).toEqual({
    message: 'Too many attempts. Try again later.',
    code: 'rate_limited',
  })
})

test('keeps each validation message on the error', () => {
  const error = toApiError(422, {
    title: 'One or more validation errors occurred.',
    errors: {
      color: ['A log type color must be a palette key.'],
      note: ['A note must be 280 characters or fewer.'],
    },
  })

  expect(error.status).toBe(422)
  expect(error.details).toEqual([
    'A log type color must be a palette key.',
    'A note must be 280 characters or fewer.',
  ])
})

test('maps an empty or unknown body to a short fallback', () => {
  expect(messageFromErrorBody(401, null)).toEqual({
    message: copy.errors.signInAgain,
    code: null,
  })
  expect(messageFromErrorBody(429, '')).toEqual({
    message: copy.errors.rateLimited,
    code: 'rate_limited',
  })
  expect(messageFromErrorBody(0, null).message).toBe(copy.errors.offline)
  expect(messageFromErrorBody(503, { title: 'Service Unavailable', status: 503 }).message).toBe(
    copy.errors.unavailable,
  )
})

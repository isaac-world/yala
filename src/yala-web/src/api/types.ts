export type TokenPair = {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export type AuthStatus = {
  authenticated: boolean
  email: string | null
  registrationOpen: boolean
}

export const authStatusKey = ['auth', 'status'] as const

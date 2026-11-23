import { createApiClient } from './client.ts'
import { useSession } from './session.ts'

export const authApi = createApiClient({
  getAccessToken: () => useSession.getState().accessToken,
  getRefreshToken: () => useSession.getState().refreshToken,
  applyTokens: (tokens) => useSession.getState().applyTokens(tokens),
  loseSession: () => useSession.getState().loseSession(),
})

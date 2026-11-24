import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'

import { authApi } from '../api/authApi.ts'
import { ApiError } from '../api/errors.ts'
import { readAccessTokenEmail } from '../api/jwt.ts'
import { useSession } from '../api/session.ts'
import { authStatusKey, type AuthStatus } from '../api/types.ts'
import { copy } from '../copy.ts'

export function useAuthStatus() {
  const phase = useSession((state) => state.phase)
  const bootError = useSession((state) => state.bootError)
  return useQuery({
    queryKey: authStatusKey,
    queryFn: () => authApi.getStatus(),
    enabled: phase === 'ready' && bootError === null,
    staleTime: Infinity,
    retry: false,
  })
}

async function statusAfterTokens(queryClient: ReturnType<typeof useQueryClient>, accessToken: string) {
  try {
    return await authApi.getStatus()
  } catch {
    const current = queryClient.getQueryData<AuthStatus>(authStatusKey)
    return {
      authenticated: true,
      email: readAccessTokenEmail(accessToken),
      registrationOpen: current?.registrationOpen ?? false,
    } satisfies AuthStatus
  }
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { email: string; password: string }) => {
      const tokens = await authApi.login(input.email, input.password)
      useSession.getState().applyTokens(tokens)
      return statusAfterTokens(queryClient, tokens.accessToken)
    },
    onSuccess: (status) => {
      queryClient.setQueryData(authStatusKey, status)
    },
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { email: string; password: string }) => {
      const tokens = await authApi.register(input.email, input.password)
      useSession.getState().applyTokens(tokens)
      return statusAfterTokens(queryClient, tokens.accessToken)
    },
    onSuccess: (status) => {
      queryClient.setQueryData(authStatusKey, status)
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: async () => {
      const refreshToken = useSession.getState().refreshToken
      const registrationOpen = queryClient.getQueryData<AuthStatus>(authStatusKey)?.registrationOpen ?? false
      if (refreshToken) {
        try {
          await authApi.logout(refreshToken)
        } catch (error) {
          if (!(error instanceof ApiError)) {
            throw error
          }
        }
      }
      useSession.getState().clearLocal()
      queryClient.clear()
      queryClient.setQueryData(authStatusKey, {
        authenticated: false,
        email: null,
        registrationOpen,
      })
    },
    onSuccess: () => {
      navigate('/login', { replace: true })
    },
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => authApi.forgotPassword(email),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: { token: string; newPassword: string }) =>
      authApi.resetPassword(input.token, input.newPassword),
  })
}

export function useChangePassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { currentPassword: string; newPassword: string }) => {
      const tokens = await authApi.changePassword(input.currentPassword, input.newPassword)
      useSession.getState().applyTokens(tokens)
      return statusAfterTokens(queryClient, tokens.accessToken)
    },
    onSuccess: (status) => {
      queryClient.setQueryData(authStatusKey, status)
    },
  })
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  return copy.errors.generic
}

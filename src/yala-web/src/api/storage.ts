export const refreshTokenStorageKey = 'yala.refreshToken'

export type TokenStorage = {
  read: () => string | null
  write: (token: string) => void
  clear: () => void
}

export function createTokenStorage(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): TokenStorage {
  return {
    read() {
      try {
        const value = storage.getItem(refreshTokenStorageKey)
        return value ? value : null
      } catch {
        return null
      }
    },
    write(token) {
      storage.setItem(refreshTokenStorageKey, token)
    },
    clear() {
      storage.removeItem(refreshTokenStorageKey)
    },
  }
}

export const tokenStorage = createTokenStorage(localStorage)

import { useCallback, useEffect, useMemo, useState } from 'react'
import { authApi, clearToken, getApiError, hasToken, saveToken } from '../api/api'
import AuthContext from './authContext'

/** @param {{children: import('react').ReactNode}} props */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  const restoreSession = useCallback(async () => {
    if (!hasToken()) {
      setUser(null)
      setSessionError('')
      setLoading(false)
      return
    }

    setLoading(true)
    setSessionError('')
    try {
      const currentUser = await authApi.currentUser()
      setUser(currentUser)
    } catch (error) {
      if (error.response?.status === 401) {
        clearToken()
        setUser(null)
      } else {
        setSessionError(getApiError(error, 'Could not restore your session. Check your connection and retry.'))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  // Restore once when the provider mounts; a retry uses the same function.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { restoreSession() }, [restoreSession])

  useEffect(() => {
    const expireSession = () => {
      clearToken()
      setUser(null)
      setSessionError('')
    }
    window.addEventListener('auth:expired', expireSession)
    return () => window.removeEventListener('auth:expired', expireSession)
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    retrySessionRestore: restoreSession,
    signIn: (result) => {
      saveToken(result.token)
      setSessionError('')
      setUser(result.user)
    },
    signOut: () => {
      clearToken()
      setSessionError('')
      setUser(null)
    },
  }), [user, loading, sessionError, restoreSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

import { createContext } from 'react'

/** @typedef {{_id: string, name: string, email: string}} AuthUser */
/** @typedef {{user: AuthUser | null, loading: boolean, sessionError: string, retrySessionRestore: () => Promise<void>, signIn: (result: {token: string, user: AuthUser}) => void, signOut: () => void}} AuthContextValue */
const AuthContext = createContext(/** @type {AuthContextValue | null} */ (null))
export default AuthContext

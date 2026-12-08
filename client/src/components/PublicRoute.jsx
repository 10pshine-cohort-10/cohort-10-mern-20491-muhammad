import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function PublicRoute() {
  const { user, loading, sessionError, retrySessionRestore } = useAuth()
  if (loading) return <div className="page-loader" role="status">Loading...</div>
  if (user) return <Navigate to="/notes" replace />
  return (
    <>
      {sessionError && (
        <div className="notice error session-notice" role="alert">
          <span>{sessionError}</span>
          <button className="retry-button" onClick={retrySessionRestore}>Retry session</button>
        </div>
      )}
      <Outlet />
    </>
  )
}

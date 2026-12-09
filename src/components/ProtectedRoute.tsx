import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useAccount } from '../context/AccountContext'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const { account, loading: accountLoading } = useAccount()
  const location = useLocation()

  if (loading || (user && accountLoading)) {
    return (
      <div className="min-h-screen grid place-items-center text-slate-400">
        Loading...
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (!account && location.pathname !== '/account-setup') {
    return <Navigate to="/account-setup" replace />
  }
  return <Outlet />
}
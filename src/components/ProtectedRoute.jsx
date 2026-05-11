import { Navigate, Outlet } from 'react-router-dom'

const ProtectedRoute = () => {
  const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true'
  const expiresAt = localStorage.getItem('authExpiresAt')
  const sessionExpired = expiresAt && new Date(expiresAt) <= new Date()

  if (sessionExpired) {
    localStorage.removeItem('isLoggedIn')
    localStorage.removeItem('authToken')
    localStorage.removeItem('authExpiresAt')
  }

  if (!isLoggedIn || sessionExpired) {
    return <Navigate to="/signin" replace />
  }

  return <Outlet />
}

export default ProtectedRoute

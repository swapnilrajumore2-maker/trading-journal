import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AccountProvider } from './context/AccountContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Login from './pages/Login'
import AccountSetup from './pages/AccountSetup'
import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'
import Settings from './pages/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AccountProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/account-setup" element={<AccountSetup />} />
              <Route element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="add-trade" element={<Placeholder title="Add Trade" phase="Phase 2" />} />
                <Route path="trades" element={<Placeholder title="Trade History" phase="Phase 2" />} />
                <Route path="journal" element={<Placeholder title="Daily Journal" phase="Phase 5" />} />
                <Route path="analytics" element={<Placeholder title="Performance Analytics" phase="Phase 4" />} />
                <Route path="account" element={<Placeholder title="Account Management" phase="Phase 4" />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Routes>
        </AccountProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
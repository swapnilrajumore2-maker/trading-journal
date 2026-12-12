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
import AddTrade from './pages/AddTrade'
import TradeHistory from './pages/TradeHistory'
import AccountManagement from './pages/AccountManagement'
import DailyJournal from './pages/DailyJournal'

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
                <Route path="add-trade" element={<AddTrade key="new" />} />
                <Route path="trades/:id/edit" element={<AddTrade key="edit" />} />
                <Route path="trades" element={<TradeHistory />} />
                <Route path="journal" element={<DailyJournal />} />
                <Route path="analytics" element={<Placeholder title="Performance Analytics" phase="Phase 4" />} />
                <Route path="account" element={<AccountManagement />} />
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
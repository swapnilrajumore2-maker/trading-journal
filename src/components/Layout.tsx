import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  LayoutDashboard, Plus, List, BookOpen, TrendingUp, Wallet, Settings,
  Menu, X, LogOut, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useAccount } from '../context/AccountContext'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/add-trade', label: 'Add Trade', icon: Plus, end: false },
  { to: '/trades', label: 'Trade History', icon: List, end: false },
  { to: '/journal', label: 'Daily Journal', icon: BookOpen, end: false },
  { to: '/analytics', label: 'Performance Analytics', icon: TrendingUp, end: false },
  { to: '/account', label: 'Account Management', icon: Wallet, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean
  onNavigate?: () => void
}) {
  const { signOut } = useAuth()
  const { account } = useAccount()

  return (
    <>
      <div className="flex items-center gap-3 px-4 h-16 border-b border-line">
        <div className="brand-badge h-9 w-9 shrink-0">
          <TrendingUp size={18} />
        </div>
        {!collapsed && <span className="font-semibold tracking-tight">Trading Journal</span>}
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                isActive
                  ? 'bg-accent/15 text-white ring-1 ring-accent/30'
                  : 'text-slate-400 hover:bg-panel2 hover:text-slate-100'
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-line p-3 space-y-2">
        {!collapsed && account && (
          <div className="px-2 text-xs text-slate-400 truncate">
            <div className="text-slate-200 font-medium truncate">{account.account_name}</div>
            <div className="truncate">{account.broker_name || 'No broker set'}</div>
          </div>
        )}
        <button
          onClick={signOut}
          title="Logout"
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 hover:bg-panel2 hover:text-loss transition-colors"
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </>
  )
}

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen md:flex">
      {/* Desktop sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen shrink-0 border-r border-line bg-panel transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <SidebarContent collapsed={collapsed} />
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-20 h-6 w-6 grid place-items-center rounded-full border border-line bg-panel2 text-slate-300 hover:text-white"
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>

      <div className="flex-1 min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between h-14 px-4 border-b border-line bg-panel/90 backdrop-blur">
          <div className="flex items-center gap-2">
            <div className="brand-badge h-8 w-8">
              <TrendingUp size={16} />
            </div>
            <span className="font-semibold">Trading Journal</span>
          </div>
          <button onClick={() => setMobileOpen(true)} className="p-2 text-slate-300">
            <Menu size={22} />
          </button>
        </header>

        <main className="p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="w-72 max-w-[85%] flex flex-col bg-panel border-r border-line">
            <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileOpen(false)}>
            <button className="m-3 p-2 text-white">
              <X size={22} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
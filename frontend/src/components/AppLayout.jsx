import React, { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  FilePlus2,
  GitCompare,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../api/client'

export default function AppLayout() {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [health, setHealth] = useState({ backend: 'CHECKING', mlLoaded: false })

  useEffect(() => {
    api
      .get('/health')
      .then(({ data }) => {
        setHealth({
          backend: data.backend || 'UP',
          mlLoaded: Boolean(data.ml_service?.model_loaded),
        })
      })
      .catch(() => setHealth({ backend: 'DOWN', mlLoaded: false }))
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems = [
    ...(user && !isAdmin
      ? [
          { to: '/citizen/dashboard', label: 'Citizen Overview', icon: LayoutDashboard },
          { to: '/citizen/submit', label: 'Report Issue', icon: FilePlus2 },
          { to: '/citizen/complaints', label: 'My Complaints', icon: ListChecks },
        ]
      : []),
    ...(isAdmin
      ? [
          { to: '/admin/dashboard', label: 'Admin Overview', icon: ShieldCheck },
          { to: '/admin/complaints', label: 'Manage Complaints', icon: ListChecks },
          { to: '/admin/duplicates', label: 'Duplicate Review', icon: GitCompare },
        ]
      : []),
    { to: '/intelligence/map', label: 'Geospatial & Hotspots', icon: MapPin },
    { to: '/intelligence/model', label: 'ML Evaluation Lab', icon: Cpu },
    { to: '/intelligence/dataset', label: 'Dataset & Analytics', icon: Database },
    { to: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
  ]

  const NavContent = () => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 border-r border-slate-800">
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-sm">
            CI
          </div>
          <div>
            <div className="text-sm font-semibold text-white tracking-tight leading-none">Civic Intelligence</div>
            <div className="text-[11px] text-slate-400 mt-1">Hyderabad ML Platform</div>
          </div>
        </Link>
        <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600/15 text-teal-400 border border-teal-500/20'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <div className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>ML Inference</span>
            <span className={`inline-flex items-center gap-1 font-mono ${health.mlLoaded ? 'text-emerald-400' : 'text-amber-400'}`}>
              <Activity className="w-3 h-3" />
              {health.mlLoaded ? 'READY' : 'OFFLINE'}
            </span>
          </div>
        </div>

        {user ? (
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-white truncate">{user.fullName}</div>
              <div className="text-[11px] text-slate-400 truncate">{isAdmin ? 'Administrator' : 'Citizen'}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="block w-full text-center py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium"
          >
            Sign In
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <NavContent />
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">
            <NavContent />
          </div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">
              Hyderabad Urban Civic Complaint &amp; ML Intelligence Platform
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/track"
              className="text-xs font-medium text-slate-600 hover:text-teal-700 px-2.5 py-1.5 rounded-md hover:bg-slate-100"
            >
              Track Code
            </Link>
            <Link
              to="/intelligence/model"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md hover:bg-teal-100"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Intelligence Lab
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

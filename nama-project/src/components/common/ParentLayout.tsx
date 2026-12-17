import {
  Baby,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Receipt,
  Settings,
  Shield,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'

const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/children', label: 'Profil Anak', icon: Baby },
  { to: '/app/products', label: 'Produk Edukasi', icon: BookOpen },
  { to: '/app/orders', label: 'Riwayat Pembelian', icon: Receipt },
  { to: '/app/settings', label: 'Pengaturan & Privasi', icon: Settings },
]

export function ParentLayout({ children }: { children: ReactNode }) {
  const { user, logout, isDemoMode, switchDemoRole } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col">
      {isDemoMode && (
        <div className="no-print bg-teal-900 text-teal-50 text-xs py-1.5 px-4 flex flex-wrap items-center justify-between gap-2">
          <span>
            Mode Demo Lokal — Login sebagai <strong>{user?.full_name}</strong> ({user?.role})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void switchDemoRole('admin').then(() => navigate('/admin'))}
              className="px-2 py-0.5 rounded bg-teal-800 hover:bg-teal-700 cursor-pointer"
            >
              Pindah ke Admin
            </button>
            <button
              type="button"
              onClick={() =>
                void switchDemoRole('super_admin').then(() => navigate('/admin'))
              }
              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
            >
              Super Admin
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row max-w-7xl w-full mx-auto">
        {/* Sidebar desktop */}
        <aside className="no-print hidden md:flex md:flex-col md:w-64 bg-white border-r border-stone-200 p-5 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold">
              T
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-none">
                TumbuhKecil
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Area Orang Tua
              </div>
            </div>
          </Link>

          <nav className="space-y-1 flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-600 hover:bg-stone-50 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}

            {(user?.role === 'admin' || user?.role === 'super_admin') && (
              <Link
                to="/admin"
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 mt-4"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Masuk Admin Panel</span>
              </Link>
            )}
          </nav>

          <div className="pt-4 border-t border-stone-100">
            <div className="text-xs font-semibold text-slate-800 truncate">
              {user?.full_name}
            </div>
            <div className="text-[11px] text-slate-500 truncate mb-3">
              {user?.email}
            </div>
            <button
              type="button"
              onClick={() => void logout().then(() => navigate('/'))}
              className="w-full flex items-center justify-center gap-2 text-xs font-medium text-slate-600 hover:text-rose-700 border border-stone-200 hover:border-rose-200 py-2 rounded-xl transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Mobile top bar */}
        <header className="no-print md:hidden bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
          <Link to="/app/dashboard" className="font-bold text-teal-800">
            TumbuhKecil
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/app/settings" className="text-xs text-slate-600">
              {user?.full_name?.split(' ')[0]}
            </Link>
            <button
              type="button"
              onClick={() => void logout().then(() => navigate('/'))}
              className="text-xs text-slate-500"
            >
              Keluar
            </button>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-stone-200 flex justify-around py-2 z-30">
        {NAV_ITEMS.slice(0, 4).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 text-[11px] px-2 py-1 ${
                  isActive ? 'text-teal-700 font-semibold' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.label.split(' ')[0]}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}

import {
  ClipboardList,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Package,
  Receipt,
  ScrollText,
  Sliders,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'

const ADMIN_NAV = [
  { to: '/admin', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/admin/questionnaires', label: 'Kuesioner & Versi', icon: ClipboardList },
  { to: '/admin/questions', label: 'Bank Pertanyaan', icon: HelpCircle },
  { to: '/admin/scoring', label: 'Aturan Skoring', icon: Sliders },
  { to: '/admin/recommendations', label: 'Rekomendasi', icon: Lightbulb },
  { to: '/admin/products', label: 'Produk Edukasi', icon: Package },
  { to: '/admin/orders', label: 'Pesanan', icon: Receipt },
  { to: '/admin/content', label: 'Konten & FAQ', icon: FileText },
  { to: '/admin/users', label: 'Pengguna & Role', icon: Users },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
]

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout, isDemoMode, switchDemoRole } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {isDemoMode && (
        <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4 flex flex-wrap items-center justify-between gap-2">
          <span>
            Mode Demo Admin — Login sebagai <strong>{user?.full_name}</strong> ({user?.role})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void switchDemoRole('parent').then(() =>
                  navigate('/app/dashboard')
                )
              }
              className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 cursor-pointer"
            >
              Pindah ke Orang Tua
            </button>
            <button
              type="button"
              onClick={() =>
                void switchDemoRole(
                  user?.role === 'super_admin' ? 'admin' : 'super_admin'
                )
              }
              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
            >
              Ganti ke {user?.role === 'super_admin' ? 'Admin' : 'Super Admin'}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col shrink-0">
          <div className="flex items-center justify-between mb-6">
            <Link to="/admin" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                TK
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm leading-none">
                  Admin Console
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {user?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                </div>
              </div>
            </Link>
            <Link
              to="/app/dashboard"
              className="text-xs text-teal-700 hover:underline"
            >
              App
            </Link>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 flex-1">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm whitespace-nowrap transition ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="hidden lg:block pt-4 border-t border-slate-100 mt-4">
            <div className="text-xs font-medium text-slate-800 truncate">
              {user?.full_name}
            </div>
            <button
              type="button"
              onClick={() => void logout().then(() => navigate('/'))}
              className="mt-2 w-full flex items-center justify-center gap-2 text-xs text-slate-600 hover:text-rose-700 border border-slate-200 py-1.5 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full">
          {children}
        </main>
      </div>
    </div>
  )
}

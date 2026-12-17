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
    <div className="min-h-screen jurnal-paper flex flex-col text-[#17234D]">
      {isDemoMode && (
        <div className="bg-[#17234D] text-white text-xs py-1.5 px-4 flex flex-wrap items-center justify-between gap-2">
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
              className="px-2.5 py-0.5 rounded bg-white/15 hover:bg-[#FFF06A] hover:text-[#17234D] font-bold cursor-pointer"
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
              className="px-2.5 py-0.5 rounded bg-[#FFF06A] text-[#17234D] font-bold cursor-pointer"
            >
              Ganti ke {user?.role === 'super_admin' ? 'Admin' : 'Super Admin'}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        <aside className="lg:w-64 bg-[#E4ECFD] border-b-2 lg:border-b-0 lg:border-r-2 border-[#17234D] p-4 flex flex-col shrink-0">
          <div className="flex items-center justify-between mb-5">
            <Link to="/admin" className="flex items-center gap-2.5">
              <div className="jurnal-mark w-9 h-9 text-sm">TK</div>
              <div>
                <div className="font-display font-extrabold text-[#17234D] text-sm leading-none">
                  Admin Console
                </div>
                <div className="font-hand text-base font-bold text-[#2448C8] leading-none mt-0.5">
                  {user?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                </div>
              </div>
            </Link>
            <Link
              to="/app/dashboard"
              className="jurnal-tag text-[11px] hover:bg-[#FFF06A]"
            >
              App
            </Link>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 flex-1">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap border-[1.5px] transition ${
                      isActive
                        ? 'bg-[#FFF06A] border-[#17234D] text-[#17234D] shadow-[2px_2px_0_#17234D]'
                        : 'bg-white/80 border-transparent hover:border-[#17234D] hover:bg-white text-[#17234D]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0 text-[#2448C8]" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="hidden lg:block pt-4 border-t border-[#17234D]/20 mt-4">
            <div className="text-xs font-bold text-[#17234D] truncate">
              {user?.full_name}
            </div>
            <button
              type="button"
              onClick={() => void logout().then(() => navigate('/'))}
              className="mt-2 w-full jurnal-btn jurnal-btn-white py-1.5 text-xs flex items-center justify-center gap-2"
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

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
    <div className="min-h-screen jurnal-paper flex flex-col text-[#17234D]">
      {isDemoMode && (
        <div className="no-print bg-[#17234D] text-white text-xs py-1.5 px-4 flex flex-wrap items-center justify-between gap-2">
          <span>
            Mode Demo Lokal — Login sebagai <strong>{user?.full_name}</strong> ({user?.role})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void switchDemoRole('admin').then(() => navigate('/admin'))}
              className="px-2.5 py-0.5 rounded bg-white/15 hover:bg-[#FFF06A] hover:text-[#17234D] font-bold cursor-pointer"
            >
              Pindah ke Admin
            </button>
            <button
              type="button"
              onClick={() =>
                void switchDemoRole('super_admin').then(() => navigate('/admin'))
              }
              className="px-2.5 py-0.5 rounded bg-[#FFF06A] text-[#17234D] font-bold cursor-pointer"
            >
              Super Admin
            </button>
          </div>
        </div>
      )}

      {/* Jurnal Tumbuh Top Folder-Tab Header */}
      <header className="no-print bg-[#E4ECFD] border-b-2 border-[#17234D] px-4 sm:px-6 pt-4">
        <div className="max-w-7xl mx-auto flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="jurnal-mark text-base w-9 h-9">T</div>
              <div>
                <div className="font-display font-extrabold text-[#17234D] leading-none">
                  TumbuhKecil
                </div>
                <div className="font-hand text-base font-bold text-[#2448C8] leading-none mt-0.5">
                  Jurnal Orang Tua
                </div>
              </div>
            </Link>

            <div className="flex items-center gap-2.5">
              {(user?.role === 'admin' || user?.role === 'super_admin') && (
                <Link
                  to="/admin"
                  className="jurnal-btn jurnal-btn-yellow text-xs px-3 py-1.5 inline-flex items-center gap-1.5"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin Panel</span>
                </Link>
              )}
              <span className="hidden sm:inline-block text-xs font-bold text-[#17234D] bg-white px-3 py-1.5 rounded-lg border-[1.5px] border-[#17234D]">
                {user?.full_name}
              </span>
              <button
                type="button"
                onClick={() => void logout().then(() => navigate('/'))}
                className="jurnal-btn jurnal-btn-white text-xs px-3 py-1.5 inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {/* Notebook Folder Tabs */}
          <nav className="flex items-end gap-1.5 overflow-x-auto pt-1 -mb-[2px]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 whitespace-nowrap px-3.5 border-[1.5px] border-[#17234D] border-b-0 rounded-t-xl text-xs sm:text-sm font-bold transition ${
                      isActive
                        ? 'bg-[#FFF06A] text-[#17234D] pt-3 pb-2.5 border-b-2 border-b-[#FFF06A]'
                        : 'bg-white text-[#56608A] hover:text-[#17234D] hover:bg-[#FFFEFA] py-2'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  )
}

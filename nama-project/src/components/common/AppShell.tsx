import { Menu, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, isDemoMode, switchDemoRole } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const navigate = useNavigate()

  const handleDemoSwitch = async (role: 'parent' | 'admin' | 'super_admin') => {
    await switchDemoRole(role)
    navigate(role === 'parent' ? '/app/dashboard' : '/admin')
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-slate-800">
      {isDemoMode && (
        <div className="no-print bg-teal-900 text-teal-50 text-xs py-2 px-4">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                <strong>Mode Demo Lokal</strong> (tersimpan di browser). Coba cepat sebagai:
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDemoSwitch('parent')}
                className="px-2.5 py-0.5 rounded-full bg-teal-800 hover:bg-teal-700 border border-teal-600 transition cursor-pointer"
              >
                Orang Tua
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('admin')}
                className="px-2.5 py-0.5 rounded-full bg-teal-800 hover:bg-teal-700 border border-teal-600 transition cursor-pointer"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('super_admin')}
                className="px-2.5 py-0.5 rounded-full bg-amber-600 hover:bg-amber-500 text-white transition cursor-pointer"
              >
                Super Admin
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              T
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900 block leading-none">
                TumbuhKecil
              </span>
              <span className="text-[11px] text-slate-500">
                Observasi &amp; Profil Belajar Anak
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <NavLink
              to="/tentang-asesmen"
              className={({ isActive }) =>
                isActive ? 'text-teal-700 font-semibold' : 'hover:text-teal-700'
              }
            >
              Tentang Asesmen
            </NavLink>
            <NavLink
              to="/produk"
              className={({ isActive }) =>
                isActive ? 'text-teal-700 font-semibold' : 'hover:text-teal-700'
              }
            >
              Produk Edukasi
            </NavLink>
            <NavLink
              to="/faq"
              className={({ isActive }) =>
                isActive ? 'text-teal-700 font-semibold' : 'hover:text-teal-700'
              }
            >
              FAQ
            </NavLink>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                {(user.role === 'admin' || user.role === 'super_admin') && (
                  <Link
                    to="/admin"
                    className="text-sm font-medium text-slate-700 hover:text-teal-700 px-3 py-2 rounded-lg"
                  >
                    Admin Panel
                  </Link>
                )}
                <Link
                  to="/app/dashboard"
                  className="text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl transition"
                >
                  Dashboard Saya
                </Link>
                <button
                  type="button"
                  onClick={() => void logout().then(() => navigate('/'))}
                  className="text-sm text-slate-500 hover:text-slate-800 px-2 py-1 cursor-pointer"
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-slate-700 hover:text-teal-700 px-3 py-2"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl shadow-sm transition"
                >
                  Mulai Asesmen
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-stone-100"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-white border-b border-stone-200 px-4 py-4 space-y-3">
            <Link
              to="/tentang-asesmen"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700"
            >
              Tentang Asesmen
            </Link>
            <Link
              to="/produk"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700"
            >
              Produk Edukasi
            </Link>
            <Link
              to="/faq"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700"
            >
              FAQ
            </Link>
            <div className="pt-2 border-t border-stone-100 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to="/app/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center text-sm font-semibold bg-teal-600 text-white py-2.5 rounded-xl"
                  >
                    Dashboard Saya
                  </Link>
                  {(user.role === 'admin' || user.role === 'super_admin') && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="w-full text-center text-sm font-medium border border-stone-200 py-2 rounded-xl"
                    >
                      Admin Panel
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center text-sm font-medium border border-stone-200 py-2 rounded-xl"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center text-sm font-semibold bg-teal-600 text-white py-2.5 rounded-xl"
                  >
                    Mulai Asesmen
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="no-print bg-white border-t border-stone-200 mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <div className="font-bold text-base text-slate-900 mb-2">
              TumbuhKecil
            </div>
            <p className="text-slate-600 leading-relaxed">
              Platform observasi terstruktur untuk membantu orang tua memahami
              kebiasaan, preferensi belajar, dan kebutuhan dukungan anak usia
              1–12 tahun.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-900 mb-2">Tautan</div>
            <ul className="space-y-1.5 text-slate-600">
              <li>
                <Link to="/tentang-asesmen" className="hover:text-teal-700">
                  Tentang Asesmen
                </Link>
              </li>
              <li>
                <Link to="/produk" className="hover:text-teal-700">
                  Katalog Produk Edukasi
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-teal-700">
                  Pertanyaan Umum (FAQ)
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-teal-700">
                  Kebijakan Privasi Data Anak
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-teal-700">
                  Syarat Penggunaan
                </Link>
              </li>
            </ul>
          </div>
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4">
            <div className="flex items-center gap-2 font-semibold text-amber-900 mb-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>Batas Penting</span>
            </div>
            <p className="text-xs text-amber-900/80 leading-relaxed">
              Seluruh hasil asesmen bersifat edukatif berdasarkan observasi
              orang tua, <strong>bukan diagnosis medis, psikologis, ADHD, autisme, atau penilaian klinis</strong>.
            </p>
          </div>
        </div>
        <div className="border-t border-stone-100 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} TumbuhKecil MVP. Hak cipta dilindungi.
        </div>
      </footer>
    </div>
  )
}

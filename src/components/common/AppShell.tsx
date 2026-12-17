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
    <div className="min-h-screen flex flex-col jurnal-paper text-[#17234D]">
      {isDemoMode && (
        <div className="no-print bg-[#17234D] text-white text-xs py-2 px-4 border-b-2 border-[#17234D]">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FFF06A] shrink-0" />
              <span>
                <strong>Mode Demo Lokal</strong> (tersimpan di browser). Coba cepat sebagai:
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDemoSwitch('parent')}
                className="px-2.5 py-0.5 rounded bg-white/15 hover:bg-[#FFF06A] hover:text-[#17234D] font-bold transition cursor-pointer"
              >
                Orang Tua
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('admin')}
                className="px-2.5 py-0.5 rounded bg-white/15 hover:bg-[#FFF06A] hover:text-[#17234D] font-bold transition cursor-pointer"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleDemoSwitch('super_admin')}
                className="px-2.5 py-0.5 rounded bg-[#FFF06A] text-[#17234D] hover:bg-[#B8F2D0] font-bold transition cursor-pointer"
              >
                Super Admin
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="no-print sticky top-0 z-30 bg-white border-b-2 border-[#17234D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="jurnal-mark text-lg">T</div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-[#17234D] block leading-none">
                TumbuhKecil
              </span>
              <span className="text-[11px] font-medium text-[#56608A]">
                Jurnal Observasi &amp; Profil Belajar Anak
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-bold text-[#17234D]">
            <NavLink
              to="/tentang-asesmen"
              className={({ isActive }) =>
                isActive
                  ? 'text-[#2448C8] underline decoration-2 underline-offset-4'
                  : 'hover:text-[#2448C8] transition'
              }
            >
              Tentang Asesmen
            </NavLink>
            <NavLink
              to="/produk"
              className={({ isActive }) =>
                isActive
                  ? 'text-[#2448C8] underline decoration-2 underline-offset-4'
                  : 'hover:text-[#2448C8] transition'
              }
            >
              Produk Edukasi
            </NavLink>
            <NavLink
              to="/faq"
              className={({ isActive }) =>
                isActive
                  ? 'text-[#2448C8] underline decoration-2 underline-offset-4'
                  : 'hover:text-[#2448C8] transition'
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
                    className="jurnal-btn jurnal-btn-yellow text-xs px-3.5 py-2"
                  >
                    Admin Panel
                  </Link>
                )}
                <Link
                  to="/app/dashboard"
                  className="jurnal-btn text-xs px-4 py-2"
                >
                  Dashboard Saya
                </Link>
                <button
                  type="button"
                  onClick={() => void logout().then(() => navigate('/'))}
                  className="text-xs font-bold text-[#56608A] hover:text-[#17234D] px-2 py-1 cursor-pointer"
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="jurnal-btn jurnal-btn-white text-xs px-4 py-2"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="jurnal-btn text-xs px-4 py-2"
                >
                  Mulai Asesmen
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden p-2 rounded-lg border-2 border-[#17234D] bg-[#FFF06A] text-[#17234D]"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-white border-b-2 border-[#17234D] px-4 py-4 space-y-3">
            <Link
              to="/tentang-asesmen"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold text-[#17234D]"
            >
              Tentang Asesmen
            </Link>
            <Link
              to="/produk"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold text-[#17234D]"
            >
              Produk Edukasi
            </Link>
            <Link
              to="/faq"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-bold text-[#17234D]"
            >
              FAQ
            </Link>
            <div className="pt-3 border-t border-[#DCE6F7] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to="/app/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="jurnal-btn w-full text-center text-sm py-2.5"
                  >
                    Dashboard Saya
                  </Link>
                  {(user.role === 'admin' || user.role === 'super_admin') && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="jurnal-btn jurnal-btn-yellow w-full text-center text-sm py-2"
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
                    className="jurnal-btn jurnal-btn-white w-full text-center text-sm py-2"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="jurnal-btn w-full text-center text-sm py-2.5"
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

      <footer className="no-print bg-white border-t-2 border-[#17234D] mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <div className="jurnal-mark text-base w-8 h-8">T</div>
              <div className="font-display font-extrabold text-base text-[#17234D]">
                TumbuhKecil
              </div>
            </div>
            <p className="text-[#56608A] leading-relaxed text-xs sm:text-sm">
              Platform observasi terstruktur seperti buku catatan pengamatan
              untuk membantu orang tua memahami kebiasaan, preferensi belajar,
              dan kebutuhan dukungan anak usia 1–12 tahun.
            </p>
          </div>
          <div>
            <div className="font-hand text-xl font-bold text-[#2448C8] mb-2">
              Tautan Cepat
            </div>
            <ul className="space-y-1.5 text-[#17234D] font-medium text-xs sm:text-sm">
              <li>
                <Link to="/tentang-asesmen" className="hover:text-[#2448C8]">
                  Tentang Asesmen
                </Link>
              </li>
              <li>
                <Link to="/produk" className="hover:text-[#2448C8]">
                  Katalog Produk Edukasi
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-[#2448C8]">
                  Pertanyaan Umum (FAQ)
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#2448C8]">
                  Kebijakan Privasi Data Anak
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#2448C8]">
                  Syarat Penggunaan
                </Link>
              </li>
            </ul>
          </div>
          <div className="jurnal-note p-5 mt-2">
            <div className="flex items-center gap-2 font-display font-extrabold text-[#17234D] mb-1.5 text-sm">
              <ShieldCheck className="w-4 h-4 text-[#2448C8]" />
              <span>Batas Penting</span>
            </div>
            <p className="text-xs text-[#17234D] leading-relaxed">
              Seluruh hasil asesmen bersifat edukatif berdasarkan observasi
              orang tua,{' '}
              <strong>
                bukan diagnosis medis, psikologis, ADHD, autisme, atau penilaian
                klinis
              </strong>
              .
            </p>
          </div>
        </div>
        <div className="border-t border-[#DCE6F7] py-4 text-center text-xs text-[#56608A] font-medium">
          © 2026 TumbuhKecil — Jurnal Tumbuh Anak Indonesia.
        </div>
      </footer>
    </div>
  )
}

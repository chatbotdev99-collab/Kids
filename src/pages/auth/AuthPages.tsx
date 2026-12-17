import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/common/AppShell'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'

export function LoginPage() {
  const { login, isDemoMode, switchDemoRole } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirect = searchParams.get('redirect') || '/app/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const profile = await login(email, password)
      if (profile.role === 'admin' || profile.role === 'super_admin') {
        navigate('/admin')
      } else {
        navigate(redirect)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Masuk ke Akun Anda
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Lanjutkan observasi atau lihat hasil asesmen anak Anda.
            </p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Kata Sandi
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-teal-700 hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm transition cursor-pointer"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          {isDemoMode && (
            <div className="pt-4 border-t border-stone-100 space-y-2">
              <div className="text-xs font-semibold text-slate-500">
                Masuk Cepat (Mode Demo):
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void switchDemoRole('parent').then(() =>
                      navigate('/app/dashboard')
                    )
                  }
                  className="text-xs py-2 rounded-xl bg-teal-50 text-teal-800 font-semibold hover:bg-teal-100 cursor-pointer"
                >
                  Orang Tua
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void switchDemoRole('admin').then(() => navigate('/admin'))
                  }
                  className="text-xs py-2 rounded-xl bg-slate-100 text-slate-800 font-semibold hover:bg-slate-200 cursor-pointer"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void switchDemoRole('super_admin').then(() =>
                      navigate('/admin')
                    )
                  }
                  className="text-xs py-2 rounded-xl bg-amber-50 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
                >
                  Super Admin
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-xs text-slate-600">
            Belum punya akun?{' '}
            <Link
              to="/register"
              className="font-semibold text-teal-700 hover:underline"
            >
              Daftar Sekarang
            </Link>
          </p>
        </div>
      </div>
    </AppShell>
  )
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [acceptPolicy, setAcceptPolicy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!acceptPolicy) {
      setError(
        'Mohon setujui Kebijakan Privasi & Persetujuan Pemrosesan Data Anak.'
      )
      return
    }
    setError(null)
    setLoading(true)
    try {
      const profile = await register({ email, password, fullName, phone })
      await dataService.recordConsent(profile.id, 'privacy_policy', 'v1.0')
      await dataService.recordConsent(profile.id, 'terms', 'v1.0')
      await dataService.recordConsent(
        profile.id,
        'child_data_processing',
        'v1.0'
      )
      navigate('/app/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftar.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Daftar Akun Orang Tua
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Gratis untuk mulai mengisi observasi anak usia 1–12 tahun.
            </p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Lengkap Orang Tua / Wali
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Ibu Rina Kusuma"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nomor WhatsApp (Opsional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 bg-stone-50 p-3 rounded-xl border border-stone-200 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptPolicy}
                onChange={(e) => setAcceptPolicy(e.target.checked)}
                className="mt-0.5 rounded accent-teal-600"
              />
              <span>
                Saya sebagai orang tua/wali menyetujui{' '}
                <Link to="/privacy" className="text-teal-700 underline">
                  Kebijakan Privasi &amp; Pemrosesan Data Anak
                </Link>{' '}
                serta{' '}
                <Link to="/terms" className="text-teal-700 underline">
                  Syarat Penggunaan
                </Link>
                , dan memahami bahwa hasil asesmen bersifat edukatif (bukan
                diagnosis).
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm transition cursor-pointer"
            >
              {loading ? 'Mendaftarkan...' : 'Buat Akun & Mulai'}
            </button>
          </form>

          <p className="text-center text-xs text-slate-600">
            Sudah memiliki akun?{' '}
            <Link
              to="/login"
              className="font-semibold text-teal-700 hover:underline"
            >
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </AppShell>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await dataService.requestPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim tautan.')
    }
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 space-y-5">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Reset Kata Sandi
          </h1>
          {sent ? (
            <div className="bg-teal-50 border border-teal-200 text-teal-900 text-sm rounded-2xl p-4 space-y-2">
              <p className="font-semibold">Tautan reset telah dikirim.</p>
              <p className="text-xs">
                Silakan periksa kotak masuk email <strong>{email}</strong> untuk
                mengatur ulang kata sandi Anda.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Terdaftar
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm cursor-pointer"
              >
                Kirim Tautan Reset
              </button>
            </form>
          )}
          <div className="text-center">
            <Link to="/login" className="text-xs text-teal-700 hover:underline">
              Kembali ke halaman Masuk
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

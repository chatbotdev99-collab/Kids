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
        <div className="jurnal-card p-6 sm:p-8 border-l-[10px] border-l-[#2448C8] space-y-6">
          <div>
            <div className="jurnal-label">Selamat datang kembali</div>
            <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
              Masuk ke Akun Anda
            </h1>
            <p className="text-sm text-[#56608A] mt-1">
              Lanjutkan observasi atau lihat hasil asesmen anak Anda.
            </p>
          </div>

          {error && (
            <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="jurnal-label block mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="jurnal-label">Kata Sandi</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-bold text-[#2448C8] hover:underline"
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
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="jurnal-btn w-full py-3 text-sm"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          {isDemoMode && (
            <div className="pt-4 border-t border-[#DCE6F7] space-y-2">
              <div className="text-xs font-bold text-[#56608A]">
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
                  className="jurnal-btn jurnal-btn-white text-xs py-2"
                >
                  Orang Tua
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void switchDemoRole('admin').then(() => navigate('/admin'))
                  }
                  className="jurnal-btn jurnal-btn-white text-xs py-2"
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
                  className="jurnal-btn jurnal-btn-yellow text-xs py-2"
                >
                  Super Admin
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-xs text-[#56608A]">
            Belum punya akun?{' '}
            <Link
              to="/register"
              className="font-extrabold text-[#2448C8] hover:underline"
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
        <div className="jurnal-card p-6 sm:p-8 border-l-[10px] border-l-[#2448C8] space-y-6">
          <div>
            <div className="jurnal-label">Mulai Jurnal Tumbuh</div>
            <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
              Daftar Akun Orang Tua
            </h1>
            <p className="text-sm text-[#56608A] mt-1">
              Gratis untuk mulai mengisi observasi anak usia 1–12 tahun.
            </p>
          </div>

          {error && (
            <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="jurnal-label block mb-1">
                Nama Lengkap Orang Tua / Wali
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Ibu Rina Kusuma"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="jurnal-label block mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="jurnal-label block mb-1">
                Nomor WhatsApp (Opsional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="jurnal-label block mb-1">Kata Sandi</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#17234D] bg-[#EEF3FF] p-3.5 rounded-lg border-[1.5px] border-[#17234D] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptPolicy}
                onChange={(e) => setAcceptPolicy(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Saya sebagai orang tua/wali menyetujui{' '}
                <Link to="/privacy" className="text-[#2448C8] font-bold underline">
                  Kebijakan Privasi &amp; Pemrosesan Data Anak
                </Link>{' '}
                serta{' '}
                <Link to="/terms" className="text-[#2448C8] font-bold underline">
                  Syarat Penggunaan
                </Link>
                , dan memahami bahwa hasil asesmen bersifat edukatif (bukan
                diagnosis).
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="jurnal-btn w-full py-3 text-sm"
            >
              {loading ? 'Mendaftarkan...' : 'Buat Akun & Mulai'}
            </button>
          </form>

          <p className="text-center text-xs text-[#56608A]">
            Sudah memiliki akun?{' '}
            <Link
              to="/login"
              className="font-extrabold text-[#2448C8] hover:underline"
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
        <div className="jurnal-card p-6 sm:p-8 border-l-[10px] border-l-[#2448C8] space-y-5">
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Reset Kata Sandi
          </h1>
          {sent ? (
            <div className="bg-[#B8F2D0] border-[1.5px] border-[#17234D] text-[#17234D] text-sm rounded-lg p-4 space-y-1.5">
              <p className="font-bold">Tautan reset telah dikirim.</p>
              <p className="text-xs">
                Silakan periksa kotak masuk email <strong>{email}</strong> untuk
                mengatur ulang kata sandi Anda.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3">
                  {error}
                </div>
              )}
              <div>
                <label className="jurnal-label block mb-1">
                  Email Terdaftar
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <button type="submit" className="jurnal-btn w-full py-3 text-sm">
                Kirim Tautan Reset
              </button>
            </form>
          )}
          <div className="text-center">
            <Link
              to="/login"
              className="text-xs font-bold text-[#2448C8] hover:underline"
            >
              Kembali ke halaman Masuk
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

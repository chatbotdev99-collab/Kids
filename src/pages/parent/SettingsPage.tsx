import { CheckCircle2, Download, ShieldCheck, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ParentLayout } from '../../components/common/ParentLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { formatDateTimeID } from '../../lib/utils/format'
import type { Consent } from '../../types/database'

export function SettingsPage() {
  const { user, refreshProfile } = useAuth()
  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [consents, setConsents] = useState<Consent[]>([])
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [deleteRequested, setDeleteRequested] = useState(false)

  useEffect(() => {
    if (!user) return
    setFullName(user.full_name)
    setPhone(user.phone ?? '')
    void dataService.getConsents(user.id).then(setConsents)
  }, [user?.id])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    await dataService.updateProfile(user.id, {
      full_name: fullName,
      phone: phone || null,
    })
    await refreshProfile()
    setSavedMsg('Profil berhasil diperbarui.')
    setTimeout(() => setSavedMsg(null), 3000)
  }

  const handleExport = async () => {
    if (!user) return
    const payload = await dataService.exportParentData(user.id)
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `data-tumbuhkecil-${user.id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <ParentLayout>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Pengaturan Akun &amp; Privasi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola informasi orang tua, persetujuan privasi, serta hak ekspor
            dan penghapusan data.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4"
        >
          <h2 className="font-bold text-slate-900">Profil Orang Tua / Wali</h2>
          {savedMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{savedMsg}</span>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
          </div>
          <button
            type="submit"
            className="bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </form>

        {/* Consents */}
        <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck className="w-5 h-5 text-teal-700" />
            <span>Catatan Persetujuan Privasi</span>
          </div>
          {consents.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada catatan persetujuan tersimpan.
            </p>
          ) : (
            <div className="space-y-2">
              {consents.map((c) => (
                <div
                  key={c.id}
                  className="text-xs bg-stone-50 rounded-xl p-3 border border-stone-200 flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-slate-800">
                      {c.consent_type} ({c.policy_version})
                    </div>
                    <div className="text-slate-500">
                      Disetujui pada {formatDateTimeID(c.accepted_at)}
                    </div>
                  </div>
                  <span className="text-emerald-700 font-semibold">Aktif</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Data export & deletion */}
        <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
          <h2 className="font-bold text-slate-900">Kontrol Data Pribadi</h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="inline-flex items-center gap-2 border border-stone-300 hover:bg-stone-50 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Data Saya (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteRequested(true)}
              className="inline-flex items-center gap-2 border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Ajukan Penghapusan Data</span>
            </button>
          </div>
          {deleteRequested && (
            <div className="bg-amber-50 border border-amber-200 text-amber-950 text-xs rounded-xl p-3">
              Permintaan penghapusan akun &amp; seluruh data anak telah dicatat.
              Tim privasi akan memproses sesuai kebijakan retensi data yang
              berlaku.
            </div>
          )}
        </div>
      </div>
    </ParentLayout>
  )
}

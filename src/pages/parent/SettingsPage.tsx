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
          <div className="jurnal-label">Keamanan &amp; Kontrol Data</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Pengaturan Akun &amp; Privasi
          </h1>
          <p className="text-sm text-[#56608A] mt-1">
            Kelola informasi orang tua, persetujuan privasi, serta hak ekspor
            dan penghapusan data.
          </p>
        </div>

        <form onSubmit={handleSave} className="jurnal-card p-6 space-y-4">
          <h2 className="font-display font-extrabold text-[#17234D]">
            Profil Orang Tua / Wali
          </h2>
          {savedMsg && (
            <div className="bg-[#B8F2D0] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2448C8]" />
              <span>{savedMsg}</span>
            </div>
          )}
          <div>
            <label className="jurnal-label block mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="jurnal-label block mb-1">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <button type="submit" className="jurnal-btn text-sm px-5 py-2.5">
            Simpan Perubahan
          </button>
        </form>

        {/* Consents */}
        <div className="jurnal-card p-6 space-y-3">
          <div className="flex items-center gap-2 font-display font-extrabold text-[#17234D]">
            <ShieldCheck className="w-5 h-5 text-[#2448C8]" />
            <span>Catatan Persetujuan Privasi</span>
          </div>
          {consents.length === 0 ? (
            <p className="text-xs text-[#56608A]">
              Belum ada catatan persetujuan tersimpan.
            </p>
          ) : (
            <div className="space-y-2">
              {consents.map((c) => (
                <div
                  key={c.id}
                  className="text-xs bg-[#EEF3FF] rounded-lg p-3 border-[1.5px] border-[#17234D] flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-[#17234D]">
                      {c.consent_type} ({c.policy_version})
                    </div>
                    <div className="text-[#56608A]">
                      Disetujui pada {formatDateTimeID(c.accepted_at)}
                    </div>
                  </div>
                  <span className="jurnal-tag bg-[#B8F2D0] text-[11px]">
                    Aktif
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Data export & deletion */}
        <div className="jurnal-card p-6 space-y-4">
          <h2 className="font-display font-extrabold text-[#17234D]">
            Kontrol Data Pribadi
          </h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="jurnal-btn jurnal-btn-white inline-flex items-center gap-2 text-xs px-4 py-2.5"
            >
              <Download className="w-4 h-4 text-[#2448C8]" />
              <span>Ekspor Data Saya (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteRequested(true)}
              className="jurnal-btn jurnal-btn-white inline-flex items-center gap-2 text-xs px-4 py-2.5"
            >
              <Trash2 className="w-4 h-4 text-[#F06A9C]" />
              <span>Ajukan Penghapusan Data</span>
            </button>
          </div>
          {deleteRequested && (
            <div className="jurnal-note p-4 text-xs text-[#17234D]">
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

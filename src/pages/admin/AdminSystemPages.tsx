import { ShieldAlert } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { AdminLayout } from '../../components/common/AdminLayout'
import { useAuth } from '../../features/auth/AuthContext'
import { dataService } from '../../lib/dataService'
import { formatDateTimeID } from '../../lib/utils/format'
import type {
  AppRole,
  AuditLog,
  CmsContent,
  Profile,
} from '../../types/database'

export function AdminContentPage() {
  const { user } = useAuth()
  const [contents, setContents] = useState<CmsContent[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState('Umum')

  const load = async () => {
    setContents(await dataService.adminListCmsContents())
  }

  useEffect(() => {
    void load()
  }, [])

  const handleAddFaq = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    await dataService.adminSaveCmsContent(user.id, {
      slug: title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, ''),
      content_type: 'faq',
      title: title.trim(),
      body: body.trim(),
      category: category.trim(),
      display_order: contents.length + 1,
      is_published: true,
    })
    setTitle('')
    setBody('')
    await load()
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Halaman Publik</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Konten &amp; FAQ
          </h1>
          <p className="text-sm text-[#56608A]">
            Kelola daftar pertanyaan umum (FAQ) dan konten edukatif publik.
          </p>
        </div>

        <form onSubmit={handleAddFaq} className="jurnal-card p-5 space-y-3">
          <div className="font-display font-extrabold text-sm text-[#17234D]">
            Tambah FAQ Baru
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Pertanyaan FAQ"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Kategori (Umum / Asesmen / Privasi)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            required
            placeholder="Jawaban yang jelas dan ramah orang tua..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          />
          <button type="submit" className="jurnal-btn text-xs px-4 py-2">
            Simpan FAQ
          </button>
        </form>

        <div className="space-y-2.5">
          {contents.map((c) => (
            <div key={c.id} className="jurnal-card p-4 space-y-1">
              <div className="jurnal-tag bg-[#EEF3FF] text-[11px]">
                {c.content_type.toUpperCase()} • {c.category}
              </div>
              <div className="font-display font-extrabold text-sm text-[#17234D] pt-1">
                {c.title}
              </div>
              <p className="text-xs text-[#56608A]">{c.body}</p>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminUsersPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState<Profile[]>([])
  const [error, setError] = useState<string | null>(null)
  const isSuperAdmin = user?.role === 'super_admin'

  const load = async () => {
    setUsers(await dataService.adminListUsers())
  }

  useEffect(() => {
    void load()
  }, [])

  const handleRoleChange = async (targetId: string, role: AppRole) => {
    if (!user) return
    setError(null)
    try {
      await dataService.superAdminChangeUserRole(user.id, targetId, role)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah role.')
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Hak Akses</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Pengguna &amp; Role
          </h1>
          <p className="text-sm text-[#56608A]">
            Perubahan role hanya diizinkan untuk <strong>Super Admin</strong>{' '}
            dan dilindungi oleh trigger server-side.
          </p>
        </div>

        {!isSuperAdmin && (
          <div className="jurnal-note p-4 text-xs text-[#17234D] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#2448C8] shrink-0" />
            <span>
              Anda masuk sebagai <strong>Admin</strong>. Pengubahan role
              pengguna dinonaktifkan — hanya Super Admin yang dapat mengubah
              role.
            </span>
          </div>
        )}

        {error && (
          <div className="bg-[#FFC4DA] border-[1.5px] border-[#17234D] text-[#17234D] text-xs font-bold rounded-lg p-3">
            {error}
          </div>
        )}

        <div className="jurnal-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#E4ECFD] border-b-[1.5px] border-[#17234D] text-xs font-extrabold text-[#17234D] uppercase">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Terdaftar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6F7]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-display font-bold text-[#17234D]">
                    {u.full_name}
                  </td>
                  <td className="px-4 py-3 text-[#56608A]">{u.email}</td>
                  <td className="px-4 py-3">
                    {isSuperAdmin ? (
                      <select
                        value={u.role}
                        onChange={(e) =>
                          void handleRoleChange(u.id, e.target.value as AppRole)
                        }
                        className="px-2.5 py-1 text-xs font-bold"
                      >
                        <option value="parent">parent</option>
                        <option value="admin">admin</option>
                        <option value="super_admin">super_admin</option>
                      </select>
                    ) : (
                      <span className="jurnal-tag bg-[#EEF3FF] text-[11px]">
                        {u.role}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#56608A]">
                    {formatDateTimeID(u.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])

  useEffect(() => {
    void dataService.adminListAuditLogs().then(setLogs)
  }, [])

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <div className="jurnal-label">Rekam Jejak Sistem</div>
          <h1 className="font-display text-2xl font-extrabold text-[#17234D]">
            Audit Logs
          </h1>
          <p className="text-sm text-[#56608A]">
            Catatan seluruh tindakan administratif penting pada sistem.
          </p>
        </div>

        <div className="jurnal-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#E4ECFD] border-b-[1.5px] border-[#17234D] text-xs font-extrabold text-[#17234D] uppercase">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Aktor</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Tabel</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6F7]">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs text-[#56608A] whitespace-nowrap">
                    {formatDateTimeID(log.created_at)}
                  </td>
                  <td className="px-4 py-3 font-bold text-[#17234D]">
                    {log.actor_name ?? log.actor_id ?? 'Sistem'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="jurnal-tag bg-[#FFF06A] font-mono text-[11px]">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#56608A]">
                    {log.entity_table}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-[#56608A]">
                    {JSON.stringify(log.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}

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
          <h1 className="text-2xl font-extrabold text-slate-900">
            Konten &amp; FAQ
          </h1>
          <p className="text-sm text-slate-600">
            Kelola daftar pertanyaan umum (FAQ) dan konten edukatif publik.
          </p>
        </div>

        <form
          onSubmit={handleAddFaq}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
        >
          <div className="font-bold text-sm text-slate-900">Tambah FAQ Baru</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Pertanyaan FAQ"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Kategori (Umum / Asesmen / Privasi)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <textarea
            rows={2}
            required
            placeholder="Jawaban yang jelas dan ramah orang tua..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <button
            type="submit"
            className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
          >
            Simpan FAQ
          </button>
        </form>

        <div className="space-y-2.5">
          {contents.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1"
            >
              <div className="text-xs font-semibold text-teal-700">
                {c.content_type.toUpperCase()} • {c.category}
              </div>
              <div className="font-bold text-sm text-slate-900">{c.title}</div>
              <p className="text-xs text-slate-600">{c.body}</p>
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
          <h1 className="text-2xl font-extrabold text-slate-900">
            Pengguna &amp; Role
          </h1>
          <p className="text-sm text-slate-600">
            Perubahan role hanya diizinkan untuk <strong>Super Admin</strong>{' '}
            dan dilindungi oleh trigger server-side.
          </p>
        </div>

        {!isSuperAdmin && (
          <div className="bg-amber-50 border border-amber-200 text-amber-950 text-xs rounded-2xl p-4 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Anda masuk sebagai <strong>Admin</strong>. Pengubahan role
              pengguna dinonaktifkan — hanya Super Admin yang dapat mengubah
              role.
            </span>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl p-3">
            {error}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Terdaftar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {u.full_name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    {isSuperAdmin ? (
                      <select
                        value={u.role}
                        onChange={(e) =>
                          void handleRoleChange(u.id, e.target.value as AppRole)
                        }
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                      >
                        <option value="parent">parent</option>
                        <option value="admin">admin</option>
                        <option value="super_admin">super_admin</option>
                      </select>
                    ) : (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                        {u.role}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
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
          <h1 className="text-2xl font-extrabold text-slate-900">Audit Logs</h1>
          <p className="text-sm text-slate-600">
            Catatan seluruh tindakan administratif penting pada sistem.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Aktor</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Tabel</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {formatDateTimeID(log.created_at)}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {log.actor_name ?? log.actor_id ?? 'Sistem'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {log.entity_table}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">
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

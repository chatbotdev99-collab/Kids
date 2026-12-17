import fs from 'node:fs'
import path from 'node:path'
import { Client } from 'pg'

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return
  const content = fs.readFileSync(envPath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    const val = line.slice(eqIdx + 1).trim()
    if (!process.env[key]) {
      process.env[key] = val
    }
  }
}

async function main() {
  const rootDir = process.cwd()
  loadEnv(path.join(rootDir, '.env'))

  const dbUrl = process.env.SUPABASE_DB_URL
  if (!dbUrl) {
    console.error('Error: SUPABASE_DB_URL tidak ditemukan di .env')
    process.exit(1)
  }

  const sqlPath = path.join(rootDir, 'supabase', 'migrations', '001_initial_schema.sql')
  const sql = fs.readFileSync(sqlPath, 'utf8')

  const client = new Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  })

  try {
    console.log('Menghubungkan ke Supabase PostgreSQL...')
    await client.connect()
    console.log('Menjalankan 001_initial_schema.sql...')
    await client.query(sql)

    const { rows } = await client.query(`
      select table_name
      from information_schema.tables
      where table_schema = 'public'
      order by table_name
    `)
    console.log(`Sukses! Total ${rows.length} tabel aktif di schema public:`)
    console.log(rows.map((r) => `  - ${r.table_name}`).join('\n'))
  } finally {
    await client.end()
  }
}

main().catch((err) => {
  console.error('Gagal menjalankan SQL ke Supabase:', err.message)
  process.exit(1)
})

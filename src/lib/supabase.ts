import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  'https://aadycgwrtyrjljpzcife.supabase.co'

const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFhZHljZ3dydHlyamxqcHpjaWZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0NjkwMjksImV4cCI6MjExMzA0NTAyOX0._3MQSYX9FWrVwaWsXYyyyF-9gA2D7kqatdzNUnvwHs0'

export const isSupabaseConfigured = true

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
})

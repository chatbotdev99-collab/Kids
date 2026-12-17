import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { dataService } from '../../lib/dataService'
import { supabase } from '../../lib/supabase'
import type { AppRole, Profile } from '../../types/database'

interface AuthContextValue {
  user: Profile | null
  loading: boolean
  isDemoMode: boolean
  refreshProfile: () => Promise<void>
  login: (email: string, password: string) => Promise<Profile>
  register: (params: {
    email: string
    password: string
    fullName: string
    phone?: string
  }) => Promise<Profile>
  logout: () => Promise<void>
  switchDemoRole: (role: AppRole) => Promise<Profile>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await dataService.getCurrentProfile()
      setUser(profile)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshProfile()

    if (supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(() => {
        void refreshProfile()
      })
      return () => {
        sub.subscription.unsubscribe()
      }
    }
  }, [refreshProfile])

  const login = useCallback(async (email: string, password: string) => {
    const profile = await dataService.login(email, password)
    setUser(profile)
    return profile
  }, [])

  const register = useCallback(
    async (params: {
      email: string
      password: string
      fullName: string
      phone?: string
    }) => {
      const profile = await dataService.register(params)
      setUser(profile)
      return profile
    },
    []
  )

  const logout = useCallback(async () => {
    await dataService.logout()
    setUser(null)
  }, [])

  const switchDemoRole = useCallback(async (role: AppRole) => {
    const profile = await dataService.switchDemoRole(role)
    setUser(profile)
    return profile
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode: dataService.isDemoMode,
        refreshProfile,
        login,
        register,
        logout,
        switchDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider')
  }
  return ctx
}

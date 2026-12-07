'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { applyAuthStateEvent } from '@/lib/auth/auth-state.mjs'
import { useRouter, usePathname } from 'next/navigation'

interface User {
  id: string
  email: string
  username: string
  avatar_url: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, username: string) => Promise<void>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function clearAllAuthStorage() {
  if (typeof window === 'undefined') return
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith('sb-') || key.startsWith('supabase') || key.startsWith('stellarhub')) {
      localStorage.removeItem(key)
    }
  })
  Object.keys(sessionStorage).forEach(key => {
    if (key.startsWith('sb-') || key.startsWith('supabase')) {
      sessionStorage.removeItem(key)
    }
  })
  // Session cookies (@supabase/ssr) — hanya dipanggil pada SIGNED_OUT / logout eksplisit.
  if (typeof document !== 'undefined') {
    document.cookie.split(';').forEach(cookie => {
      const name = cookie.split('=')[0].trim()
      if (name.startsWith('sb-') || name.startsWith('supabase') || name.startsWith('stellarhub')) {
        document.cookie = `${name}=; Max-Age=0; path=/`
      }
    })
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  const [supabase] = useState(() => createClient())
  const isMountedRef = useRef(true)
  const authEventRef = useRef(0)

  const saveUserToLocalStorage = (userData: User | null) => {
    if (typeof window !== 'undefined') {
      if (userData) {
        localStorage.setItem('stellarhub_user', JSON.stringify(userData))
        localStorage.setItem('stellarhub_user_timestamp', Date.now().toString())
      } else {
        localStorage.removeItem('stellarhub_user')
        localStorage.removeItem('stellarhub_user_timestamp')
      }
    }
  }

  const userFromSession = (sessionUser: any): User => ({
    id: sessionUser.id,
    email: sessionUser.email || '',
    username:
      sessionUser.user_metadata?.username ||
      sessionUser.email?.split('@')[0] ||
      'User',
    avatar_url:
      sessionUser.user_metadata?.avatar_url ||
      `https://ui-avatars.com/api/?name=${sessionUser.email?.split('@')[0]}&background=random`,
  })

  const buildUserData = async (sessionUser: any): Promise<User> => {
    const fallback = userFromSession(sessionUser)
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', sessionUser.id)
      .single()

    return {
      ...fallback,
      username: profile?.username || fallback.username,
      avatar_url: profile?.avatar_url || fallback.avatar_url,
    }
  }

  const checkAuth = useCallback(async () => {
    let isSettled = false
    const fallbackTimer = setTimeout(() => {
      if (!isSettled) {
        isSettled = true
        if (isMountedRef.current) {
          setLoading(false)
        }
      }
    }, 5000) // 5 seconds max wait

    try {
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error) {
        // Transient network/refresh error: do NOT wipe sb-* tokens or cached user
        return
      }
      if (!isMountedRef.current) return

      const verifiedUser = session?.user
      if (verifiedUser) {
        const userData = await buildUserData(verifiedUser)
        if (!isMountedRef.current) return
        setUser(userData)
        saveUserToLocalStorage(userData)
      } else {
        setUser(null)
        saveUserToLocalStorage(null)
      }
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        console.error('checkAuth error:', error)
      }
    } finally {
      clearTimeout(fallbackTimer)
      if (!isSettled) {
        isSettled = true
        if (isMountedRef.current) {
          setLoading(false)
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase])

  useEffect(() => {
    let mounted = true
    isMountedRef.current = true
    
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('stellarhub_user')
      if (stored) {
        try {
          setUser(JSON.parse(stored))
          setLoading(false)
        } catch {
          localStorage.removeItem('stellarhub_user')
        }
      }
    }
    
    checkAuth()

    const scheduleProfileRefresh = (sessionUser: any) => {
      const version = ++authEventRef.current
      // Supabase invokes auth callbacks while holding its internal auth lock.
      // Defer the profile query to a macrotask so the lock is released first;
      // awaiting it inside the callback deadlocks every request needing auth.
      setTimeout(() => {
        if (!mounted || version !== authEventRef.current) return
        void buildUserData(sessionUser)
          .then((userData) => {
            if (!mounted || version !== authEventRef.current) return
            setUser(userData)
            saveUserToLocalStorage(userData)
          })
          .catch((error) => {
            console.error('Profile refresh error:', error)
          })
      }, 0)
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event: string, session: any) => {
        console.log('Auth event:', event)
        
        if (!mounted) return

        applyAuthStateEvent(event, session, {
          onUser: (sessionUser: any) => {
            const userData = userFromSession(sessionUser)
            setUser(userData)
            saveUserToLocalStorage(userData)
          },
          onSignedOut: () => {
            authEventRef.current += 1
            setUser(null)
            clearAllAuthStorage()
          },
          scheduleProfileRefresh,
        })
      }
    )

    return () => {
      mounted = false
      isMountedRef.current = false
      subscription.unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string) => {
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        if (error.message.includes('Email not confirmed')) throw new Error('EMAIL_NOT_CONFIRMED')
        throw error
      }
    } finally {
      setLoading(false)
    }
  }

  const register = async (email: string, password: string, username: string) => {
    setLoading(true)
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email, password,
        options: { data: { username } },
      })
      if (authError) throw authError
      if (authData.user) {
        await supabase.from('profiles').insert({
          id: authData.user.id,
          username,
          avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${authData.user.id}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      }
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      // Force timeout on signOut to guarantee it never hangs the UI
      await Promise.race([
        supabase.auth.signOut({ scope: 'global' }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Logout timeout')), 3000))
      ]);
    } catch (e) {
      console.error('Logout error/timeout:', e)
    } finally {
      clearAllAuthStorage()
      setUser(null)
      window.location.href = '/login'
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider')
  return context
}
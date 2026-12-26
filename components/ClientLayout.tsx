'use client'

import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import { useAuth } from "@/app/contexts/AuthContext"
import { useTheme } from "@/app/contexts/ThemeContext"
import Navbar from "@/components/shared/Navbar"

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, loading } = useAuth()
  const { theme } = useTheme()
  const router = useRouter()

  const pathname = usePathname()

  const isLandingPage = pathname === '/'
  const isAuthPage = pathname === '/login' || pathname === '/register' || pathname === '/forgot-password'
  const isLegalPage = pathname === '/privacy' || pathname === '/terms'
  const isPublicPath = isLandingPage || isAuthPage || isLegalPage || pathname?.startsWith('/auth/')

  useEffect(() => {
    if (!loading && !user && !isPublicPath) {
      // Client-side navigation keeps the app mounted (no full reload wiping
      // in-flight state); middleware still refreshes the auth session.
      router.replace(`/login?next=${encodeURIComponent(pathname || '/feed')}`)
    }
  }, [loading, user, isPublicPath, pathname, router])

  if (loading && !isPublicPath) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100svh', background: 'var(--bg)'
      }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%',
          border: '2px solid rgba(129,140,248,0.15)',
          borderTopColor: '#818cf8',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  if (!loading && !user && !isPublicPath) {
    return null
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: 64 }}>
        {children}
      </main>
    </>
  )
}
'use client'

import { usePathname } from 'next/navigation'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTheme } from '@/app/contexts/ThemeContext'
import { createClient } from '@/lib/supabase/client'
import { Logo } from './Logo'
import { 
  Bell, User, LogOut, Settings, Moon, Sun, 
  Menu, X, Sparkles, ChevronDown, 
  Home, Compass, Telescope, BookOpen
} from 'lucide-react'
import Link from 'next/link'
import { useState, useEffect, useRef } from 'react'

/**
 * NAVBAR CSS - Injected directly to ensure 100% stability
 */
const NAV_CSS = `
  :root { --nav-surface:rgba(9,9,11,0.85); --nav-line:rgba(255,255,255,0.1); --nav-hover:rgba(255,255,255,0.05); --nav-hover-2:rgba(255,255,255,0.1); --nav-panel:#09090b; --nav-text:#a1a1aa; --nav-text-strong:#fff; --nav-text-mid:#d4d4d8; --nav-text-dim:#71717a; --nav-avatar-ring:#09090b; }
  [data-theme="light"] { --nav-surface:rgba(255,255,255,0.88); --nav-line:rgba(15,23,42,0.08); --nav-hover:rgba(15,23,42,0.05); --nav-hover-2:rgba(15,23,42,0.08); --nav-panel:#ffffff; --nav-text:#475569; --nav-text-strong:#0f172a; --nav-text-mid:#334155; --nav-text-dim:#64748b; --nav-avatar-ring:#ffffff; }
  .sh-nav { position:fixed; top:0; left:0; right:0; z-index:1000; height:64px; display:flex; align-items:center; background:var(--nav-surface); backdrop-filter:blur(20px); border-bottom:1px solid var(--nav-line); }
  .sh-nav__bar { width:100%; max-width:1200px; margin:0 auto; padding:0 20px; display:flex; align-items:center; justify-content:space-between; }
  .sh-nav__links { display:none; align-items:center; gap:8px; }
  @media(min-width:768px){ .sh-nav__links { display:flex; } }
  .nav-link { display:flex; align-items:center; gap:8px; padding:8px 16px; border-radius:12px; font-size:14px; font-weight:500; color:var(--nav-text); text-decoration:none; transition:all 0.2s; position:relative; }
  .nav-link:hover, .nav-link.is-active { color:var(--nav-text-strong); background:var(--nav-hover); }
  .nav-link.is-active .nav-link-pill { position:absolute; inset:0; border-radius:12px; border:1px solid rgba(99,102,241,0.3); background:rgba(99,102,241,0.1); z-index:-1; }
  .sh-nav__actions { display:flex; align-items:center; gap:12px; }
  .nav-icon-btn { width:36px; height:36px; border-radius:10px; border:1px solid var(--nav-line); background:var(--nav-hover); color:var(--nav-text); cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all 0.2s; position:relative; }
  .nav-icon-btn:hover { color:var(--nav-text-strong); background:var(--nav-hover-2); }
  .nav-notif-dot { position:absolute; top:-4px; right:-4px; width:14px; height:14px; background:#ef4444; border-radius:50%; border:2px solid var(--nav-avatar-ring); }
  .nav-icon-btn-wrap { position:relative; }
  .nav-notif-badge { position:absolute; top:-5px; right:-5px; min-width:17px; height:17px; padding:0 4px; background:#ef4444; color:#fff; border-radius:9999px; border:2px solid var(--nav-avatar-ring); font-size:10px; font-weight:700; display:flex; align-items:center; justify-content:center; line-height:1; pointer-events:none; }
  .nav-notif-dropdown { position:absolute; top:46px; right:0; width:320px; max-width:calc(100vw - 32px); background:var(--nav-panel); border:1px solid var(--nav-line); border-radius:16px; box-shadow:0 16px 48px rgba(0,0,0,0.45); overflow:hidden; z-index:1100; }
  .nav-notif-head { display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-bottom:1px solid rgba(255,255,255,0.07); }
  .nav-notif-list { max-height:320px; overflow-y:auto; padding:6px; display:flex; flex-direction:column; gap:2px; }
  .nav-notif-item { display:flex; align-items:flex-start; gap:10px; padding:10px; border-radius:10px; text-decoration:none; color:var(--nav-text-mid); transition:background 0.15s; cursor:pointer; }
  .nav-notif-item:hover { background:var(--nav-hover); }
  .nav-notif-item.is-unread { background:rgba(99,102,241,0.08); }
  .nav-notif-foot { border-top:1px solid rgba(255,255,255,0.07); padding:10px 14px; text-align:center; }
  .nav-profile-btn { display:flex; align-items:center; gap:10px; padding:4px 12px 4px 4px; border-radius:12px; border:1px solid var(--nav-line); background:var(--nav-hover); cursor:pointer; color:var(--nav-text-strong); transition:all 0.2s; }
  .nav-profile-btn:hover { background:var(--nav-hover-2); }
  .nav-avatar { width:28px; height:28px; border-radius:8px; background:linear-gradient(135deg,#6366f1,#0ea5e9); display:flex; align-items:center; justify-content:center; font-weight:bold; overflow:hidden; }
  .nav-avatar img { width:100%; height:100%; object-fit:cover; }
  .nav-username { font-size:13px; font-weight:500; display:none; }
  @media(min-width:480px){ .nav-username { display:block; } }
  .nav-dropdown { position:absolute; top:70px; right:20px; width:240px; background:var(--nav-panel); border:1px solid var(--nav-line); border-radius:16px; box-shadow:0 10px 40px rgba(0,0,0,0.35); overflow:hidden; z-index:1100; padding:8px; }
  .nav-dropdown-item { display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:10px; color:var(--nav-text); text-decoration:none; font-size:13px; transition:all 0.2s; cursor:pointer; border:none; background:none; width:100%; text-align:left; }
  .nav-dropdown-item:hover { color:var(--nav-text-strong); background:var(--nav-hover); }
  .nav-dropdown-item--danger { color:#f87171; }
  .nav-dropdown-item--danger:hover { background:rgba(239,68,68,0.1); color:#f87171; }
  .nav-mobile-toggle { display:flex; flex-direction:column; gap:4px; width:36px; height:36px; border-radius:10px; border:1px solid var(--nav-line); background:var(--nav-hover); cursor:pointer; align-items:center; justify-content:center; }
  @media(min-width:768px){ .nav-mobile-toggle { display:none; } }
  .ham-line { width:18px; height:2px; background:var(--nav-text); border-radius:2px; transition:all 0.3s; }
  .nav-mobile-toggle.is-open .ham-line:nth-child(1) { transform: translateY(6px) rotate(45deg); }
  .nav-mobile-toggle.is-open .ham-line:nth-child(2) { opacity: 0; }
  .nav-mobile-toggle.is-open .ham-line:nth-child(3) { transform: translateY(-6px) rotate(-45deg); }
  .nav-mobile-drawer { position:fixed; top:74px; left:16px; right:16px; background:var(--nav-panel); border:1px solid var(--nav-line); border-radius:16px; padding:8px; z-index:1000; display:flex; flex-direction:column; gap:4px; box-shadow:0 20px 40px rgba(0,0,0,0.5); }
  .nav-mobile-link { display:flex; align-items:center; gap:12px; padding:12px 16px; border-radius:12px; color:var(--nav-text); text-decoration:none; font-size:14px; font-weight:500; }
  .nav-mobile-link.is-active { color:var(--nav-text-strong); background:rgba(99,102,241,0.1); }
`

interface NavNotif {
  id: string
  type: string
  post_id: string | null
  message: string
  is_read: boolean
  created_at: string
  actor?: { username: string; avatar_url: string | null } | null
}

function formatNotifTime(d: string) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'baru saja'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}j`
  return `${Math.floor(s / 86400)}h`
}

function MainNav({ user, logout }: any) {
  const { theme, toggleTheme } = useTheme()
  const pathname = usePathname()
  const supabase = createClient()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<NavNotif[]>([])
  const profileRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  const links = [
    { label: 'Feed', href: '/feed', icon: Home },
    { label: 'Explore', href: '/explore', icon: Compass },
    { label: 'NASA', href: '/nasa', icon: Telescope },
    { label: 'Sky', href: '/sky', icon: Moon },
    { label: 'Observasi', href: '/observations', icon: BookOpen },
  ]

  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [])

  useEffect(() => {
    if (!user?.id) return
    let active = true

    const fetchNotifications = async () => {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('id,type,post_id,message,is_read,created_at,actor:profiles!notifications_actor_id_fkey(username,avatar_url)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10)

        if (!error && data) {
          if (active) {
            setNotifications(
              data.map((item: any) => ({
                ...item,
                actor: Array.isArray(item.actor) ? item.actor[0] ?? null : item.actor ?? null,
              }))
            )
          }
          return
        }

        const { data: fallback } = await supabase
          .from('notifications')
          .select('id,type,post_id,message,is_read,created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10)

        if (active && fallback) {
          setNotifications(fallback as NavNotif[])
        }
      } catch {
        // Ignore notification fetch errors in navbar
      }
    }

    fetchNotifications()

    const channel = supabase
      .channel(`nav-notifs-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        async (payload: any) => {
          let next = payload.new as NavNotif
          try {
            if (payload.new?.actor_id) {
              const { data: actor } = await supabase
                .from('profiles')
                .select('username,avatar_url')
                .eq('id', payload.new.actor_id)
                .single()
              if (actor) next = { ...next, actor }
            }
          } catch {
            // Ignore actor enrichment failure
          }
          if (active) {
            setNotifications(prev => [next, ...prev.filter(n => n.id !== next.id)].slice(0, 10))
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload: any) => {
          if (active) {
            setNotifications(prev =>
              prev.map(n => (n.id === payload.new.id ? { ...n, ...payload.new } : n))
            )
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload: any) => {
          if (active) {
            setNotifications(prev => prev.filter(n => n.id !== payload.old.id))
          }
        }
      )
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  const unreadCount = notifications.filter(n => !n.is_read).length

  const markAsRead = async (id: string) => {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)))
    try {
      await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    } catch {
      // Ignore errors
    }
  }

  const markAllRead = async () => {
    if (!user?.id) return
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false)
    } catch {
      // Ignore errors
    }
  }

  const getNotifHref = (n: NavNotif) => {
    if (n.post_id) return `/post/${n.post_id}`
    if (n.type === 'follow' && n.actor?.username) return `/profile/${n.actor.username}`
    return '/notifications'
  }

  return (
    <nav className="sh-nav">
      <style>{NAV_CSS}</style>
      <div className="sh-nav__bar">
        <Link href="/feed" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <Logo size={28} glow />
          <span style={{ color: 'var(--nav-text-strong)', fontWeight: 'bold', fontSize: 18, letterSpacing: '-0.02em' }}>StellarHub</span>
        </Link>

        <div className="sh-nav__links">
          {links.map(l => (
            <Link key={l.href} href={l.href} className={`nav-link ${pathname === l.href ? 'is-active' : ''}`}>
              <l.icon size={16} /> {l.label}
              {pathname === l.href && <div className="nav-link-pill" />}
            </Link>
          ))}
        </div>

        <div className="sh-nav__actions">
          <button className="nav-icon-btn" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}
          </button>
          
          <div className="nav-icon-btn-wrap" ref={notifRef}>
            <button
              className="nav-icon-btn"
              aria-label="Notifications"
              onClick={() => {
                setNotifOpen(o => !o)
                setProfileOpen(false)
              }}
            >
              <Bell size={18}/>
              {unreadCount > 0 && (
                <span className="nav-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </button>
            {notifOpen && (
              <div className="nav-notif-dropdown">
                <div className="nav-notif-head">
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--nav-text-strong)' }}>Notifikasi</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#818cf8',
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      Tandai semua dibaca
                    </button>
                  )}
                </div>
                <div className="nav-notif-list">
                  {notifications.length === 0 ? (
                    <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 12.5, color: 'var(--nav-text-dim)' }}>
                      Belum ada notifikasi
                    </div>
                  ) : (
                    notifications.map(n => (
                      <Link
                        key={n.id}
                        href={getNotifHref(n)}
                        className={`nav-notif-item ${!n.is_read ? 'is-unread' : ''}`}
                        onClick={() => {
                          if (!n.is_read) markAsRead(n.id)
                          setNotifOpen(false)
                        }}
                      >
                        <div className="nav-avatar" style={{ width: 28, height: 28, flexShrink: 0, fontSize: 11 }}>
                          {n.actor?.avatar_url ? (
                            <img src={n.actor.avatar_url} alt="" />
                          ) : (
                            (n.actor?.username?.[0] || 'N').toUpperCase()
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, lineHeight: 1.4, color: '#e4e4e7' }}>
                            <strong style={{ color: 'var(--nav-text-strong)' }}>{n.actor?.username || 'Seseorang'}</strong>{' '}
                            {n.message}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--nav-text-dim)', marginTop: 2 }}>
                            {formatNotifTime(n.created_at)}
                          </div>
                        </div>
                        {!n.is_read && (
                          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#818cf8', flexShrink: 0, marginTop: 5 }} />
                        )}
                      </Link>
                    ))
                  )}
                </div>
                <div className="nav-notif-foot">
                  <Link
                    href="/notifications"
                    onClick={() => setNotifOpen(false)}
                    style={{ fontSize: 12.5, fontWeight: 600, color: '#818cf8', textDecoration: 'none' }}
                  >
                    Lihat semua
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="nav-profile-wrap" ref={profileRef} style={{ position: 'relative' }}>
            <button className="nav-profile-btn" onClick={() => setProfileOpen(!profileOpen)}>
              <div className="nav-avatar">
                {user?.avatar_url ? <img src={user.avatar_url} alt="" /> : user?.username?.[0] || 'U'}
              </div>
              <span className="nav-username">{user?.username || 'User'}</span>
              <ChevronDown size={14} style={{ opacity: 0.5 }}/>
            </button>
            {profileOpen && (
              <div className="nav-dropdown">
                <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)', marginBottom: 4 }}>
                  <div style={{ fontWeight: 'bold', fontSize: 13, color: 'var(--nav-text-strong)' }}>{user?.username}</div>
                  <div style={{ fontSize: 11, color: '#52525b' }}>{user?.email}</div>
                </div>
                <Link href={`/profile/${user?.username}`} className="nav-dropdown-item" onClick={() => setProfileOpen(false)}><User size={14}/> Profil Saya</Link>
                <Link href="/settings" className="nav-dropdown-item" onClick={() => setProfileOpen(false)}><Settings size={14}/> Pengaturan</Link>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '4px 0' }} />
                <button className="nav-dropdown-item nav-dropdown-item--danger" onClick={() => { logout(); setProfileOpen(false); }}><LogOut size={14}/> Keluar</button>
              </div>
            )}
          </div>

          <button className={`nav-mobile-toggle ${mobileOpen ? 'is-open' : ''}`} onClick={() => setMobileOpen(!mobileOpen)}>
            <span className="ham-line" />
            <span className="ham-line" />
            <span className="ham-line" />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="nav-mobile-drawer">
          {links.map(l => (
            <Link key={l.href} href={l.href} className={`nav-mobile-link ${pathname === l.href ? 'is-active' : ''}`} onClick={() => setMobileOpen(false)}>
              <l.icon size={16}/> {l.label}
            </Link>
          ))}
          <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '4px 8px' }} />
          <button className="nav-mobile-link" style={{ color: '#f87171', border: 'none', background: 'none', width: '100%', textAlign: 'left' }} onClick={() => { logout(); setMobileOpen(false); }}>
            <LogOut size={16}/> Keluar
          </button>
        </div>
      )}
    </nav>
  )
}

function LandingNav({ user }: any) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  return (
    <nav className={`sh-nav ${scrolled ? 'scrolled' : ''}`} style={{ background: scrolled ? 'rgba(9,9,11,0.9)' : 'transparent', border: 'none' }}>
      <style>{NAV_CSS}</style>
      <div className="sh-nav__bar">
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <Logo size={28} glow />
          <span style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>StellarHub</span>
        </Link>
        <div className="sh-nav__actions">
          {user ? (
            <Link href="/feed" style={{ padding: '8px 20px', borderRadius: 12, background: '#fff', color: '#000', fontWeight: 'bold', textDecoration: 'none', fontSize: 14 }}>Launch App</Link>
          ) : (
            <>
              <Link href="/login" style={{ color: '#a1a1aa', textDecoration: 'none', fontSize: 14, fontWeight: '500' }}>Sign In</Link>
              <Link href="/register" style={{ padding: '8px 20px', borderRadius: 12, background: '#fff', color: '#000', fontWeight: 'bold', textDecoration: 'none', fontSize: 14, marginLeft: 10 }}>Get Started</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const pathname = usePathname()

  const isLanding = pathname === '/'
  const isAuth = ['/login', '/register', '/forgot-password'].some(p => pathname?.startsWith(p))

  if (isAuth) {
    return (
      <nav style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <Logo size={28} glow />
          <span style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>StellarHub</span>
        </Link>
      </nav>
    )
  }

  if (isLanding) return <LandingNav user={user} />
  if (user) return <MainNav user={user} logout={logout} />
  
  return <LandingNav user={user} />
}
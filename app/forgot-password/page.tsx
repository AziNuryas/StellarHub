'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { Mail, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${siteUrl}/auth/callback?next=/settings`,
      });
      if (error) throw error;
      setSent(true);
      toast.success('Link reset password telah dikirim ke email kamu.');
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengirim link reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100svh',
      background: '#050810',
      color: '#f0f0ff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 440,
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 24,
        padding: 36,
        backdropFilter: 'blur(24px)',
      }}>
        <Link
          href="/login"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'rgba(167,139,250,0.85)',
            fontSize: 13,
            textDecoration: 'none',
            marginBottom: 20,
          }}
        >
          <ArrowLeft size={14} /> Back to Sign In
        </Link>

        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: '0 0 8px' }}>
          Reset Password
        </h1>
        <p style={{ fontSize: 14, color: 'rgba(180,185,220,0.65)', margin: '0 0 24px', lineHeight: 1.6 }}>
          Masukkan email akun kamu untuk menerima tautan reset password.
        </p>

        {sent ? (
          <div style={{
            padding: 20,
            borderRadius: 14,
            background: 'rgba(16,185,129,0.08)',
            border: '1px solid rgba(16,185,129,0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#34d399', fontWeight: 600 }}>
              <CheckCircle2 size={18} /> Email terkirim
            </div>
            <p style={{ fontSize: 13, color: 'rgba(220,225,255,0.8)', margin: 0, lineHeight: 1.5 }}>
              Cek inbox (atau folder spam) untuk <strong>{email}</strong> dan ikuti tautan reset password.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ position: 'relative' }}>
              <Mail
                size={16}
                style={{
                  position: 'absolute',
                  left: 14,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'rgba(120,125,175,0.5)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="email"
                required
                placeholder="astro@explorer.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '13px 14px 13px 42px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  color: '#f0f0ff',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '13px 20px',
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #7c3aed, #0ea5e9)',
                color: '#fff',
                fontWeight: 600,
                fontSize: 14,
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? 'Mengirim...' : 'Kirim Link Reset'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

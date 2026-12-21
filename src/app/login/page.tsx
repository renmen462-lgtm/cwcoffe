'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Lock, User, ArrowLeft, LogIn, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { resolveStaffLoginEmail } from '@/lib/auth-identifier';
import { BrandLogo } from '@/components/BrandLogo';
import { useToast } from '@/components/ToastProvider';
import { cwSound } from '@/lib/sound';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const nextPath = searchParams.get('next') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const resolvedEmail = resolveStaffLoginEmail(email);
      if (!resolvedEmail) {
        throw new Error('Masukkan username atau email yang valid.');
      }

      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });

      if (error) {
        throw new Error(error.message);
      }

      const role = String(data.user?.app_metadata?.role ?? '');
      if (!['super_admin', 'admin', 'kasir'].includes(role)) {
        await supabase.auth.signOut();
        throw new Error('Akun ini belum memiliki hak akses Admin / Kasir.');
      }

      cwSound.play('success');
      showToast('Login berhasil! Mengalihkan ke panel CW Coffee...', 'success');

      if (role === 'kasir') {
        router.push('/kasir');
      } else {
        router.push(nextPath.startsWith('/') ? nextPath : '/admin');
      }
      router.refresh();
    } catch (err) {
      cwSound.play('error');
      const msg =
        err instanceof Error
          ? err.message === 'Invalid login credentials'
            ? 'Username/email atau password salah. Silakan coba lagi.'
            : err.message
          : 'Gagal masuk. Periksa koneksi Anda.';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07163A] text-white relative overflow-hidden">
      <div className="absolute inset-0 opacity-25">
        <img
          src="/images/brand/cw-outlet-courtyard.jpg"
          alt="CW Coffee Outlet"
          className="w-full h-full object-cover"
        />
      </div>

      <header className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <Link href="/">
          <BrandLogo light />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Landing Page</span>
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md bg-white text-[#0B2154] rounded-3xl p-7 sm:p-8 shadow-2xl border border-[#DCE4EE]"
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest font-bold text-[#B8820E]">
                <Clock className="w-3.5 h-3.5" /> CW Coffee 24 Jam
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Login Admin & Kasir
              </h1>
            </div>
            <img
              src="/images/brand/cw-logo.png"
              alt="CW Coffee"
              className="w-12 h-12 rounded-2xl object-cover shadow-sm border border-[#D99B16]/40"
            />
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#52627A] mb-1.5"
              >
                Username atau Email Admin / Kasir
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="text"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin atau admin@cwcoffee.id"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#52627A] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#52627A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F4F7FA] border border-[#DCE4EE] text-sm focus:outline-none focus:ring-2 focus:ring-[#D99B16]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#0B2154] hover:bg-[#133275] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer shadow-md mt-2"
            >
              <LogIn className="w-4 h-4 text-[#F3C969]" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk ke Kasir & Admin'}</span>
            </button>
          </form>

          <p className="text-[11px] text-center text-[#52627A] mt-6">
            #SemangatTiadaBatas • Terhubung ke Supabase Auth Singapore
          </p>
        </motion.div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#07163A] text-white text-sm">
          Memuat halaman login...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}

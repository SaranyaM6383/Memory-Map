import { motion } from 'framer-motion';
import { ArrowLeft, Info, Lock, Mail, Orbit, Sparkles, User } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GalaxyBackground } from '../components/GalaxyBackground';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const navigate = useNavigate();
  const { login, register, enterDemo, capabilities } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, fullName);
      }
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await enterDemo();
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enter demo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080B18] px-4 py-10 text-white">
      <div className="pointer-events-none fixed inset-0 bg-galaxy-radial" />
      <GalaxyBackground density={40} className="fixed opacity-55" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md"
      >
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-xs text-slate-300 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to MemoryMap AI
        </Link>

        <div className="gradient-border-card glass-panel p-7 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/20 shadow-violet-glow">
              <Orbit className="h-5 w-5 text-[#C4B5FD]" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                {mode === 'login' ? 'Welcome Back' : 'Create Your Memory Vault'}
              </h1>
              <p className="text-xs text-slate-400">
                Every Memory Has a Place. Every Story Has a Connection.
              </p>
            </div>
          </div>

          {capabilities && capabilities.mode === 'demo' && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Running in <strong>Local Demo Mode</strong> (no Supabase/Gemini keys detected in{' '}
                <code>.env</code>). Accounts and uploads persist locally in <code>.data/</code>.
              </span>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#080B18]/70 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-medium transition ${
                mode === 'login' ? 'bg-[#8B5CF6] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-medium transition ${
                mode === 'register' ? 'bg-[#8B5CF6] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs text-slate-300">Full Name</label>
                <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#080B18]/75 px-3.5 py-2.5 focus-within:border-[#8B5CF6]">
                  <User className="h-4 w-4 text-slate-400" />
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ananya Krishnan"
                    className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs text-slate-300">Email Address</label>
              <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#080B18]/75 px-3.5 py-2.5 focus-within:border-[#8B5CF6]">
                <Mail className="h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-slate-300">Password</label>
              <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#080B18]/75 px-3.5 py-2.5 focus-within:border-[#8B5CF6]">
                <Lock className="h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] py-3 text-sm font-semibold text-white shadow-violet-glow transition hover:opacity-95 disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In to MemoryMap'
                  : 'Create Private Vault'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] uppercase tracking-wider text-slate-400">or</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 py-2.5 text-sm font-medium text-sky-200 transition hover:bg-[#38BDF8]/20"
          >
            <Sparkles className="h-4 w-4" />
            Explore Interactive Demo (Sample Data)
          </button>
        </div>
      </motion.div>
    </div>
  );
}

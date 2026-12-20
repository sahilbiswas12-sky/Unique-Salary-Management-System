import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, Eye, EyeOff, Sun, Moon } from 'lucide-react';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
} from '../lib/firebase';
import { AUTH_HERO_URL, DEFAULT_COMPANY_LOGO_URL } from '../data/seed';
import { Button, Field, inputClassName } from './ui';

type AuthMode = 'signin' | 'register' | 'forgot';

export function AuthScreen({
  onEnterDemo,
  onSignedIn,
  isDark,
  onToggleTheme,
}: {
  onEnterDemo: () => void;
  onSignedIn: (email: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      onSignedIn(cred.user.email || '');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/cancelled-popup-request') {
        setError('A sign-in popup is already open. Please finish or close it and try again.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(
          `This domain (${host}) is not authorized for Google Sign-In yet. Add it under Firebase Console → Authentication → Settings → Authorized domains, or continue in a local workspace.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setError('Google Sign-In is not enabled for this project yet. Enable it in Firebase Console → Authentication → Sign-in method.');
      } else if (code === 'auth/network-request-failed') {
        setError('Network error while contacting Google Sign-In. Please check your connection and try again.');
      } else if (code === 'auth/internal-error' || code === 'auth/web-storage-unsupported') {
        setError(
          'Google Sign-In could not finish in this browser context. Please allow popups and third-party cookies/storage, or continue in a local workspace.'
        );
      } else {
        setError(
          `Unable to complete Google Sign-In${code ? ` (${code})` : ''}. You can also continue in a local workspace.`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode !== 'forgot' && password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        onSignedIn(cred.user.email || '');
      } else if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user).catch(() => undefined);
        setNotice('Account created. A verification email has been sent to your inbox.');
        onSignedIn(cred.user.email || '');
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice('Password reset instructions have been sent if that email is registered.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console. Please use Google Sign-In or enable Email/Password under Firebase Authentication → Sign-in method.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setError('Incorrect email or password.');
      } else if (code === 'auth/email-already-in-use') {
        setError('An account already exists for this email address.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a few minutes before trying again.');
      } else {
        setError('Authentication could not be completed. Please check your credentials or use Google Sign-In.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F7F8FA] dark:bg-[#0B1120]">
      {/* Left Visual Column */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-900">
        <img
          src={AUTH_HERO_URL}
          alt="Minimalist modern finance workspace"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3">
            <img
              src={DEFAULT_COMPANY_LOGO_URL}
              alt="Wagebook logo"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-contain bg-white p-1 shrink-0"
            />
            <span className="font-display text-xl font-bold tracking-tight">Wagebook</span>
          </div>

          <div className="max-w-lg">
            <p className="text-xs font-medium tracking-wide text-teal-300">
              Payroll & Personal Finance Workspace
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.15] tracking-tight text-balance">
              Every salary, deduction, tax slab, and payslip in one quiet ledger.
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Built for salaried professionals, freelancers, HR managers, and finance teams to run accurate payroll calculations, generate branded PDF payslips, track loans, and analyze savings with complete privacy.
            </p>
            <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-3 gap-6">
              <div>
                <div className="font-mono text-lg font-semibold tabular-nums">FY 2026–27</div>
                <div className="mt-0.5 text-xs text-slate-400">New & Old tax slabs</div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold tabular-nums">6 Currencies</div>
                <div className="mt-0.5 text-xs text-slate-400">Multi-company ready</div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold tabular-nums">PDF · XLSX</div>
                <div className="mt-0.5 text-xs text-slate-400">Instant audit exports</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
            <span>Encrypted transport · Role-based access · Append-only audit logs</span>
          </div>
        </div>
      </div>

      {/* Right Sign-in Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-16">
        <div className="flex items-center justify-between">
          <div className="lg:hidden flex items-center gap-2.5">
            <img
              src={DEFAULT_COMPANY_LOGO_URL}
              alt="Wagebook logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Wagebook
            </span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-8">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {mode === 'signin'
              ? 'Sign in to Wagebook'
              : mode === 'register'
                ? 'Create your account'
                : 'Reset your password'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {mode === 'signin'
              ? 'Access your cloud-synced payroll records, payslips, and financial reports.'
              : mode === 'register'
                ? 'Start managing salary structures, taxes, and expenses securely.'
                : 'Enter your registered email address to receive a recovery link.'}
          </p>

          {/* Primary Google Sign-In */}
          <div className="mt-6">
            <Button
              variant="secondary"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </Button>
          </div>

          <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or use email</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <Field label="Email address" htmlFor="auth-email">
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className={inputClassName}
              />
            </Field>

            {mode !== 'forgot' && (
              <Field label="Password" htmlFor="auth-password">
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className={`${inputClassName} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </Field>
            )}

            {error && (
              <div
                className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2.5"
                role="alert"
              >
                {error}
              </div>
            )}
            {notice && (
              <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2.5">
                {notice}
              </div>
            )}

            <Button type="submit" variant="primary" disabled={loading} className="w-full">
              {loading
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Send Recovery Link'}
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setNotice('');
                  }}
                  className="hover:text-teal-700 dark:hover:text-teal-400 font-medium cursor-pointer"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setNotice('');
                  }}
                  className="hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setNotice('');
                }}
                className="hover:text-teal-700 dark:hover:text-teal-400 font-medium cursor-pointer"
              >
                Back to sign in
              </button>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
            <Button variant="secondary" onClick={onEnterDemo} className="w-full">
              <span>Open Local Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
            <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
              Start with a clean, zero-balance workspace saved privately in your browser.
            </p>
          </div>
        </div>

        <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center">
          Wagebook never exposes passwords, API keys, or unmasked bank numbers in your browser.
        </p>
      </div>
    </div>
  );
}

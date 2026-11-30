import { useState, type FormEvent } from 'react';
import { Church as ChurchIcon, Eye, EyeOff, KeyRound, MailCheck, Wrench } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { OfflineBanner } from '../components/common/OfflineBanner';
import { FormField } from '../components/forms/FormField';
import { TextInput } from '../components/forms/TextInput';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getFriendlyErrorMessage, getSupabase } from '../lib/supabase';
import { isValidEmail } from '../lib/utils';

type AuthMode = 'signin' | 'signup' | 'forgot';

export default function Login() {
  const { isConfigured, authError } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode !== 'forgot' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      const sb = getSupabase();

      if (mode === 'signin') {
        const { error } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        showToast('success', 'Welcome back', 'Signed in to ChurchDesk.');
      } else if (mode === 'signup') {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setInfoMsg(
            'Your account was created! Please check your email inbox and click the confirmation link before signing in.'
          );
        } else {
          showToast('success', 'Account created', 'Let us set up or connect your church.');
        }
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfoMsg(
          'If an account exists for that email, a password reset link has been sent. Please check your inbox and spam folder.'
        );
      }
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-cream-100">
      <OfflineBanner />

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-5">
          {/* Brand header */}
          <div className="text-center space-y-2">
            <div className="h-14 w-14 rounded-2xl bg-forest-700 text-white flex items-center justify-center mx-auto shadow-sm">
              <ChurchIcon className="h-7 w-7 text-gold-300" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 tracking-tight">
              ChurchDesk
            </h1>
            <p className="text-sm text-ink-600">
              Simple, accessible church management and administration.
            </p>
          </div>

          {!isConfigured ? (
            <Card className="border-gold-300 bg-gold-50/60">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-gold-100 text-gold-700 flex items-center justify-center shrink-0">
                  <Wrench className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-2 text-sm text-ink-800">
                  <h2 className="font-semibold text-base text-ink-900">
                    Supabase Connection Setup Needed
                  </h2>
                  <p>
                    ChurchDesk needs your Supabase project URL and publishable key before users can sign in.
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-ink-700">
                    <li>Copy <code className="font-mono bg-white px-1 rounded">.env.example</code> to <code className="font-mono bg-white px-1 rounded">.env</code> (or set environment variables in Netlify).</li>
                    <li>Add <code className="font-mono bg-white px-1 rounded">VITE_SUPABASE_URL</code> and <code className="font-mono bg-white px-1 rounded">VITE_SUPABASE_PUBLISHABLE_KEY</code>.</li>
                    <li>Run <code className="font-mono bg-white px-1 rounded">supabase/schema.sql</code> in your Supabase SQL Editor.</li>
                    <li>Restart the dev server or redeploy.</li>
                  </ol>
                </div>
              </div>
            </Card>
          ) : (
            <Card>
              <div className="mb-5">
                <h2 className="text-xl font-semibold text-ink-900">
                  {mode === 'signin'
                    ? 'Sign in to your church'
                    : mode === 'signup'
                      ? 'Create a ChurchDesk account'
                      : 'Reset your password'}
                </h2>
                <p className="text-sm text-ink-600 mt-1">
                  {mode === 'signin'
                    ? 'Enter your authorized email and password to continue.'
                    : mode === 'signup'
                      ? 'New pastors, secretaries, treasurers, or coordinators start here.'
                      : 'We will email you a link to set a new password.'}
                </p>
              </div>

              {(errorMsg || authError) && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
                >
                  {errorMsg || authError}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="mb-4 rounded-xl border border-forest-200 bg-forest-50 px-3.5 py-3 text-sm text-forest-900 flex items-start gap-2.5"
                >
                  <MailCheck className="h-5 w-5 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'signup' && (
                  <FormField id="auth-full-name" label="Full Name" required hint="Example: Ptr. Juan Dela Cruz">
                    <TextInput
                      id="auth-full-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </FormField>
                )}

                <FormField id="auth-email" label="Email Address" required hint="Example: secretary@gracechurch.ph">
                  <TextInput
                    id="auth-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="name@church.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FormField>

                {mode !== 'forgot' && (
                  <FormField
                    id="auth-password"
                    label="Password"
                    required
                    hint={mode === 'signup' ? 'Use at least 6 characters.' : undefined}
                  >
                    <div className="relative">
                      <TextInput
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pr-12"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-ink-600 hover:bg-cream-200 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </FormField>
                )}

                <Button type="submit" loading={submitting} size="lg" className="w-full">
                  {mode === 'signin'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
                </Button>
              </form>

              <div className="mt-5 pt-4 border-t border-cream-300 flex flex-col gap-2 text-sm text-center">
                {mode === 'signin' && (
                  <>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 text-forest-800 hover:underline font-medium cursor-pointer"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      <span>Forgot your password?</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="min-h-[44px] text-ink-700 hover:text-forest-800 hover:underline cursor-pointer"
                    >
                      New to ChurchDesk? <span className="font-semibold text-forest-800">Create an account</span>
                    </button>
                  </>
                )}

                {mode !== 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="min-h-[44px] text-forest-800 hover:underline font-medium cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                )}
              </div>
            </Card>
          )}

          <p className="text-center text-xs text-ink-500">
            Designed for churches and ministries across the Philippines.
          </p>
        </div>
      </div>
    </div>
  );
}

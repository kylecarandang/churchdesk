import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { FormField } from '../components/forms/FormField';
import { TextInput } from '../components/forms/TextInput';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getFriendlyErrorMessage, getSupabase } from '../lib/supabase';

export default function ResetPassword() {
  const navigate = useNavigate();
  const { clearPasswordRecovery } = useAuth();
  const { showToast } = useToast();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg('Please choose a password with at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setErrorMsg('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setSubmitting(true);
    try {
      const sb = getSupabase();
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
      clearPasswordRecovery();
      showToast('success', 'Password updated', 'You may now continue using ChurchDesk.');
      navigate('/', { replace: true });
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-cream-100 px-4 py-8">
      <Card className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-xl bg-forest-700 text-white flex items-center justify-center shrink-0">
            <KeyRound className="h-5 w-5 text-gold-300" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-ink-900">Set New Password</h1>
            <p className="text-sm text-ink-600">Enter a new password for your ChurchDesk account.</p>
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField id="new-password" label="New Password" required hint="Minimum 6 characters">
            <TextInput
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </FormField>

          <FormField id="confirm-password" label="Confirm New Password" required>
            <TextInput
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </FormField>

          <Button type="submit" loading={submitting} className="w-full" size="lg">
            Save New Password
          </Button>
        </form>
      </Card>
    </div>
  );
}

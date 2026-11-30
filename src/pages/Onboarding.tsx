import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Church as ChurchIcon, LogOut, Mail, RefreshCw } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { FormField } from '../components/forms/FormField';
import { TextInput } from '../components/forms/TextInput';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getFriendlyErrorMessage, getSupabase } from '../lib/supabase';

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, profile, authError, selectChurch, refreshAuthContext, signOut } = useAuth();
  const { showToast } = useToast();

  const [churchName, setChurchName] = useState('');
  const [denomination, setDenomination] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [adminName, setAdminName] = useState(profile?.full_name ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreateChurch = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (churchName.trim().length < 2) {
      setErrorMsg('Please enter your church or ministry name.');
      return;
    }

    setSubmitting(true);
    try {
      const sb = getSupabase();
      const { data: newChurchId, error } = await sb.rpc('create_church_with_admin', {
        p_church_name: churchName.trim(),
        p_denomination: denomination.trim() || null,
        p_city: city.trim() || null,
        p_province: province.trim() || null,
        p_admin_full_name: adminName.trim() || null,
      });
      if (error) throw error;

      if (newChurchId) {
        selectChurch(String(newChurchId));
      }

      const loaded = await refreshAuthContext();
      if (loaded.length > 0) {
        showToast('success', 'Church setup complete', `${churchName.trim()} is ready.`);
        navigate('/', { replace: true });
      } else {
        setErrorMsg(
          'Your church workspace was created, but we could not load your membership yet. Please click "Check for Invitation" or refresh the page.'
        );
      }
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckInvites = async () => {
    setCheckingInvite(true);
    setErrorMsg(null);
    try {
      const sb = getSupabase();
      const { data: claimedCount, error } = await sb.rpc('claim_pending_invitations');
      if (error) throw error;
      const loaded = await refreshAuthContext();
      if (loaded.length > 0) {
        showToast(
          'success',
          Number(claimedCount) > 0 ? 'Invitation accepted' : 'Church workspace loaded',
          'Welcome to your church workspace.'
        );
        navigate('/', { replace: true });
      } else {
        showToast(
          'info',
          'No pending invitation found',
          `Ask your church administrator to invite ${user?.email ?? 'your email'} in User Management.`
        );
      }
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setCheckingInvite(false);
    }
  };

  return (
    <div className="min-h-dvh bg-cream-100 px-4 py-8">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-forest-700 text-white flex items-center justify-center shrink-0">
              <ChurchIcon className="h-6 w-6 text-gold-300" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-forest-900">Welcome to ChurchDesk</h1>
              <p className="text-sm text-ink-600">Signed in as {user?.email}</p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void signOut()}
            icon={<LogOut className="h-4 w-4" />}
          >
            Sign Out
          </Button>
        </div>

        {/* Option A: Join via invitation */}
        <Card className="bg-forest-50/60 border-forest-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm">
                <h2 className="font-semibold text-ink-900">Invited by your church?</h2>
                <p className="text-ink-700 mt-0.5">
                  If your Pastor or Administrator already invited{' '}
                  <span className="font-medium">{user?.email}</span>, tap below to check and join.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={checkingInvite}
              onClick={() => void handleCheckInvites()}
              icon={<RefreshCw className="h-4 w-4" />}
              className="shrink-0"
            >
              Check for Invitation
            </Button>
          </div>
        </Card>

        {/* Option B: First Administrator Church Setup */}
        <Card>
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-ink-900">Set Up a New Church</h2>
            <p className="text-sm text-ink-600 mt-1">
              Starting ChurchDesk for your congregation or ministry? Create your church workspace below. You will be registered as the initial Pastor / Administrator.
            </p>
          </div>

          {(errorMsg || authError) && (
            <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
              {errorMsg || authError}
            </div>
          )}

          <form onSubmit={handleCreateChurch} className="space-y-4">
            <FormField
              id="setup-church-name"
              label="Church or Ministry Name"
              required
              hint="Example: Grace Community Fellowship — Makati"
            >
              <TextInput
                id="setup-church-name"
                value={churchName}
                onChange={(e) => setChurchName(e.target.value)}
                placeholder="Enter church name"
                required
              />
            </FormField>

            <FormField
              id="setup-admin-name"
              label="Your Full Name"
              hint="Displayed to your church team"
            >
              <TextInput
                id="setup-admin-name"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Example: Ptr. Juan Dela Cruz"
              />
            </FormField>

            <FormField
              id="setup-denomination"
              label="Denomination or Network (Optional)"
              hint="Example: Baptist, Evangelical, Independent, Christian Fellowship"
            >
              <TextInput
                id="setup-denomination"
                value={denomination}
                onChange={(e) => setDenomination(e.target.value)}
                placeholder="Optional"
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="setup-city" label="City / Municipality (Optional)" hint="Example: Quezon City">
                <TextInput
                  id="setup-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City or town"
                />
              </FormField>
              <FormField id="setup-province" label="Province / Region (Optional)" hint="Example: Metro Manila">
                <TextInput
                  id="setup-province"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="Province"
                />
              </FormField>
            </div>

            <Button type="submit" loading={submitting} size="lg" className="w-full">
              Create Church Workspace
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

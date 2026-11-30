import { useEffect, useState, type FormEvent } from 'react';
import { Church as ChurchIcon, CloudUpload, KeyRound, LogOut, RefreshCw, Smartphone, User } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { FormField } from '../components/forms/FormField';
import { SelectInput } from '../components/forms/SelectInput';
import { TextInput } from '../components/forms/TextInput';
import { useAuth } from '../hooks/useAuth';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { useOfflineSync } from '../hooks/useOfflineSync';
import { useToast } from '../hooks/useToast';
import { ROLE_LABELS } from '../lib/permissions';
import { getFriendlyErrorMessage, getSupabase } from '../lib/supabase';

export default function Settings() {
  const {
    user,
    profile,
    activeChurch,
    activeMembership,
    memberships,
    selectChurch,
    can,
    refreshAuthContext,
    signOut,
  } = useAuth();
  const { showToast } = useToast();
  const { canInstall, isInstalled, promptInstall } = useInstallPrompt();
  const { isOnline, pendingCount, syncing, syncNow } = useOfflineSync();

  const canEditChurch = can('can_manage_users');

  // Personal profile state
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Church info state
  const [churchName, setChurchName] = useState(activeChurch?.name ?? '');
  const [denomination, setDenomination] = useState(activeChurch?.denomination ?? '');
  const [address, setAddress] = useState(activeChurch?.address ?? '');
  const [city, setCity] = useState(activeChurch?.city ?? '');
  const [province, setProvince] = useState(activeChurch?.province ?? '');
  const [churchPhone, setChurchPhone] = useState(activeChurch?.phone ?? '');
  const [churchEmail, setChurchEmail] = useState(activeChurch?.email ?? '');
  const [savingChurch, setSavingChurch] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile]);

  useEffect(() => {
    setChurchName(activeChurch?.name ?? '');
    setDenomination(activeChurch?.denomination ?? '');
    setAddress(activeChurch?.address ?? '');
    setCity(activeChurch?.city ?? '');
    setProvince(activeChurch?.province ?? '');
    setChurchPhone(activeChurch?.phone ?? '');
    setChurchEmail(activeChurch?.email ?? '');
  }, [activeChurch]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const sb = getSupabase();
      const { error } = await sb
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        })
        .eq('id', user.id);
      if (error) throw error;
      await refreshAuthContext();
      showToast('success', 'Profile saved');
    } catch (error) {
      showToast('error', 'Unable to save profile', getFriendlyErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('error', 'Password too short', 'Please enter at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match');
      return;
    }

    setSavingPassword(true);
    try {
      const sb = getSupabase();
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', 'Password updated');
    } catch (error) {
      showToast('error', 'Unable to update password', getFriendlyErrorMessage(error));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveChurch = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeChurch || !canEditChurch) return;
    if (churchName.trim().length < 2) {
      showToast('error', 'Church name required');
      return;
    }

    setSavingChurch(true);
    try {
      const sb = getSupabase();
      const { error } = await sb
        .from('churches')
        .update({
          name: churchName.trim(),
          denomination: denomination.trim() || null,
          address: address.trim() || null,
          city: city.trim() || null,
          province: province.trim() || null,
          phone: churchPhone.trim() || null,
          email: churchEmail.trim() || null,
        })
        .eq('id', activeChurch.id);
      if (error) throw error;
      await refreshAuthContext();
      showToast('success', 'Church information saved');
    } catch (error) {
      showToast('error', 'Unable to update church details', getFriendlyErrorMessage(error));
    } finally {
      setSavingChurch(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">Settings</h1>
        <p className="text-sm text-ink-600 mt-1">
          Manage your personal profile, church details, and device preferences.
        </p>
      </div>

      {/* Multi-church switcher */}
      {memberships.length > 1 ? (
        <Card>
          <CardHeader
            title="Active Church Workspace"
            subtitle="Your account belongs to multiple churches. Switch anytime."
          />
          <SelectInput
            aria-label="Active church workspace"
            value={activeChurch?.id ?? ''}
            onChange={(e) => selectChurch(e.target.value)}
          >
            {memberships.map((m) => (
              <option key={m.church_id} value={m.church_id}>
                {m.church?.name} ({ROLE_LABELS[m.role]})
              </option>
            ))}
          </SelectInput>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Personal Profile */}
        <Card>
          <CardHeader
            title="My Profile"
            subtitle={profile?.email}
            action={
              activeMembership ? (
                <Badge tone="forest">{ROLE_LABELS[activeMembership.role]}</Badge>
              ) : null
            }
          />
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <FormField id="set-name" label="Full Name" required>
              <TextInput
                id="set-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </FormField>

            <FormField id="set-phone" label="Contact Number (Optional)" hint="Example: 0917 123 4567">
              <TextInput
                id="set-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormField>

            <Button type="submit" loading={savingProfile} icon={<User className="h-4 w-4" />}>
              Save Changes
            </Button>
          </form>
        </Card>

        {/* Change Password */}
        <Card>
          <CardHeader title="Account Security" subtitle="Update your ChurchDesk password." />
          <form onSubmit={handleChangePassword} className="space-y-4">
            <FormField id="set-new-pw" label="New Password" hint="Minimum 6 characters">
              <TextInput
                id="set-new-pw"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </FormField>

            <FormField id="set-confirm-pw" label="Confirm New Password">
              <TextInput
                id="set-confirm-pw"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="submit"
                variant="secondary"
                loading={savingPassword}
                icon={<KeyRound className="h-4 w-4" />}
              >
                Update Password
              </Button>

              <Button
                variant="ghost"
                onClick={() => void signOut()}
                className="text-red-700 hover:bg-red-50"
                icon={<LogOut className="h-4 w-4" />}
              >
                Sign Out
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Church Details */}
      <Card>
        <CardHeader
          title="Church Information"
          subtitle="Currency: Philippine Peso (PHP ₱) · Timezone: Asia/Manila"
          action={<ChurchIcon className="h-5 w-5 text-forest-700" aria-hidden="true" />}
        />

        <form onSubmit={handleSaveChurch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="ch-name" label="Church Name" required>
              <TextInput
                id="ch-name"
                value={churchName}
                onChange={(e) => setChurchName(e.target.value)}
                disabled={!canEditChurch}
                required
              />
            </FormField>

            <FormField id="ch-denom" label="Denomination / Fellowship">
              <TextInput
                id="ch-denom"
                value={denomination}
                onChange={(e) => setDenomination(e.target.value)}
                disabled={!canEditChurch}
              />
            </FormField>
          </div>

          <FormField id="ch-address" label="Street Address">
            <TextInput
              id="ch-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              disabled={!canEditChurch}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="ch-city" label="City / Municipality">
              <TextInput
                id="ch-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={!canEditChurch}
              />
            </FormField>

            <FormField id="ch-province" label="Province / Region">
              <TextInput
                id="ch-province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                disabled={!canEditChurch}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="ch-phone" label="Church Phone">
              <TextInput
                id="ch-phone"
                type="tel"
                inputMode="tel"
                value={churchPhone}
                onChange={(e) => setChurchPhone(e.target.value)}
                disabled={!canEditChurch}
              />
            </FormField>

            <FormField id="ch-email" label="Church Email">
              <TextInput
                id="ch-email"
                type="email"
                inputMode="email"
                value={churchEmail}
                onChange={(e) => setChurchEmail(e.target.value)}
                disabled={!canEditChurch}
              />
            </FormField>
          </div>

          {canEditChurch ? (
            <Button type="submit" loading={savingChurch}>
              Save Changes
            </Button>
          ) : (
            <p className="text-xs text-ink-500">
              Only a Pastor or Administrator may edit church details.
            </p>
          )}
        </form>
      </Card>

      {/* Offline Sync Status */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <CloudUpload className="h-5 w-5 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-base text-ink-900">Offline Viewing &amp; Auto-Sync</h2>
                <Badge tone={isOnline ? 'success' : 'warning'}>
                  {isOnline ? 'Online' : 'Offline'}
                </Badge>
              </div>
              <p className="text-sm text-ink-600 mt-0.5 tabular-nums">
                {pendingCount > 0
                  ? `${pendingCount} offline ${pendingCount === 1 ? 'change' : 'changes'} waiting to sync to Supabase. Local cache clears automatically when you Sign Out.`
                  : 'All changes are synced. Recent records are stored privately in this browser so you can view and queue edits even without internet.'}
              </p>
            </div>
          </div>

          {pendingCount > 0 && isOnline ? (
            <Button
              variant="secondary"
              loading={syncing}
              onClick={() => void syncNow()}
              icon={<RefreshCw className="h-4 w-4" />}
              className="shrink-0"
            >
              Sync Now
            </Button>
          ) : null}
        </div>
      </Card>

      {/* App & PWA Info */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <Smartphone className="h-5 w-5 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-base text-ink-900">Mobile App Installation (PWA)</h2>
              <p className="text-sm text-ink-600 mt-0.5">
                {isInstalled
                  ? 'ChurchDesk is currently running in installed app mode.'
                  : 'Install ChurchDesk on your Android Chrome home screen for quick one-tap access and offline support.'}
              </p>
            </div>
          </div>

          {canInstall ? (
            <Button variant="secondary" onClick={() => void promptInstall()} className="shrink-0">
              Install ChurchDesk
            </Button>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

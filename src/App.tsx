import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingState } from './components/common/LoadingState';
import { ToastContainer } from './components/common/ToastContainer';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { OfflineSyncProvider } from './hooks/useOfflineSync';
import { ToastProvider } from './hooks/useToast';
import { I18nProvider } from './i18n';

const Login = lazy(() => import('./pages/Login'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Administrative = lazy(() => import('./pages/Administrative'));
const Finance = lazy(() => import('./pages/Finance'));
const Operations = lazy(() => import('./pages/Operations'));
const Reports = lazy(() => import('./pages/Reports'));
const HelpSupport = lazy(() => import('./pages/HelpSupport'));
const UserManagement = lazy(() => import('./pages/UserManagement'));
const Settings = lazy(() => import('./pages/Settings'));

function AppRoutes() {
  const { loading, session, activeMembership, isPasswordRecovery } = useAuth();

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-cream-100">
        <LoadingState message="Opening ChurchDesk..." />
      </div>
    );
  }

  if (isPasswordRecovery && session) {
    return (
      <Suspense fallback={<LoadingState message="Loading password reset..." />}>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<Navigate to="/reset-password" replace />} />
        </Routes>
      </Suspense>
    );
  }

  if (!session) {
    return (
      <Suspense fallback={<LoadingState message="Loading sign in..." />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    );
  }

  if (!activeMembership) {
    return (
      <Suspense fallback={<LoadingState message="Loading church setup..." />}>
        <Routes>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="*" element={<Navigate to="/onboarding" replace />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <AppShell>
      <Suspense fallback={<LoadingState message="Loading page..." />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/administrative" element={<Administrative />} />
          <Route path="/finance" element={<Finance />} />
          <Route path="/operations" element={<Operations />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/help" element={<HelpSupport />} />
          <Route path="/users" element={<UserManagement />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <OfflineSyncProvider>
            <BrowserRouter>
              <AppRoutes />
              <ToastContainer />
            </BrowserRouter>
          </OfflineSyncProvider>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

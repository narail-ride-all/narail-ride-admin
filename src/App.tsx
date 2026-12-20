import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ManifestSwitcher } from './components/ManifestSwitcher';
import { MissingEnvScreen } from './components/MissingEnvScreen';
import { isFirebaseConfigured } from './firebase';
import { APP_MODE } from './lib/appMode';
import { HomePage } from './pages/HomePage';
import { UserPanelPage } from './pages/UserPanelPage';
import { DriverPanelPage } from './pages/DriverPanelPage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { InstallPage } from './pages/InstallPage';

export default function App() {
  if (!isFirebaseConfigured) {
    return (
      <ErrorBoundary>
        <MissingEnvScreen />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ManifestSwitcher />
          <Layout>
            <Routes>
              {APP_MODE === 'user' && (
                <>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/user" element={<UserPanelPage />} />
                  <Route path="/dashboard" element={<UserPanelPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </>
              )}

              {APP_MODE === 'driver' && (
                <>
                  <Route path="/" element={<DriverPanelPage />} />
                  <Route path="/driver" element={<DriverPanelPage />} />
                  <Route path="/dashboard" element={<DriverPanelPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </>
              )}

              {APP_MODE === 'admin' && (
                <>
                  <Route path="/" element={<AdminPanelPage />} />
                  <Route path="/admin" element={<AdminPanelPage />} />
                  <Route path="/install" element={<InstallPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </>
              )}
            </Routes>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useAppState } from './context/AppStateContext';
import { Navbar } from './components/Navbar';
import { SplashScreen } from './components/SplashScreen';
import { CircularSpinner } from './components/ui/Loaders';
import { CheckCircle2, AlertCircle } from 'lucide-react';

// Lazy-load heavy portals, map views, and Firebase/OSRM bundles on demand
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const ParentDashboard = lazy(() =>
  import('./pages/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);
const DriverDashboard = lazy(() =>
  import('./pages/DriverDashboard').then((m) => ({ default: m.DriverDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AIChatDrawer = lazy(() =>
  import('./components/AIChatDrawer').then((m) => ({ default: m.AIChatDrawer }))
);
const DriverActiveRide = lazy(() =>
  import('./components/DriverActiveRide').then((m) => ({ default: m.DriverActiveRide }))
);

const PortalSuspenseFallback = () => (
  <div
    role="status"
    aria-label="Loading LunchMate portal"
    style={{
      minHeight: '60dvh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      color: 'var(--text-muted)',
      fontFamily: 'var(--font-ui)',
    }}
  >
    <CircularSpinner size={28} stroke={3} color="#F97316" />
    <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>Loading LunchMate...</span>
  </div>
);

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('LunchMate ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            textAlign: 'center',
            background: '#0F172A',
            color: '#FFFFFF',
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(239,68,68,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#EF4444',
              marginBottom: 16,
            }}
          >
            <AlertCircle size={36} />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 900, marginBottom: 8, color: '#FFFFFF' }}>
            LunchMate Encountered a Display Issue
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#94A3B8', maxWidth: 480, marginBottom: 20 }}>
            {this.state.error?.message ||
              'A component encountered an issue. Tap below to refresh and resume cleanly.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: '#EA580C',
              color: '#FFF',
              border: 'none',
              borderRadius: 12,
              padding: '12px 26px',
              fontWeight: 800,
              fontSize: '0.92rem',
              cursor: 'pointer',
            }}
          >
            Refresh &amp; Resume App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const StandaloneMapWrapper = ({ orderId }) => {
  const { orders } = useAppState();
  const order = orders.find((o) => o.id === orderId);
  if (!order) {
    return (
      <div style={{ padding: 40, color: 'white', background: '#000', height: '100dvh' }}>
        Order closed or not found. You can close this tab.
      </div>
    );
  }
  return (
    <Suspense fallback={<PortalSuspenseFallback />}>
      <DriverActiveRide order={order} onBack={() => window.close()} />
    </Suspense>
  );
};

export default function App() {
  const { activeRole, toastNotification, showLogin, closeLogin, intendedRole } = useAppState();
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);

  // Skip splash for authenticated portal restores, /login deep links, or standalone map links
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash || '';
    if (hash.startsWith('#driver-map-')) return false;
    if (path !== '/' && path !== '') return false;
    try {
      if (localStorage.getItem('lm-auth-token')) return false;
    } catch {
      // ignore storage failure
    }
    return true;
  });

  const [standaloneMap, setStandaloneMap] = useState(null);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#driver-map-')) {
      setStandaloneMap(hash.replace('#driver-map-', ''));
      setShowSplash(false);
    }
  }, []);

  useEffect(() => {
    if (activeRole !== 'landing' || showLogin) {
      setShowSplash(false);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [activeRole, showLogin]);

  const handleSplashFinish = () => {
    setShowSplash(false);
  };

  const isDashboard = ['parent', 'driver', 'admin'].includes(activeRole);

  if (standaloneMap) {
    return <StandaloneMapWrapper orderId={standaloneMap} />;
  }

  return (
    <ErrorBoundary>
      <div style={{ minHeight: '100dvh', background: 'var(--bg-base)' }}>
        {showSplash && <SplashScreen onFinish={handleSplashFinish} />}

        {!showSplash && showLogin && (
          <Suspense fallback={<PortalSuspenseFallback />}>
            <LoginPage intendedRole={intendedRole} onBack={closeLogin} />
          </Suspense>
        )}

        {!showSplash && !showLogin && (
          <>
            {toastNotification && (
              <div
                role="status"
                aria-live="polite"
                className="lm-toast-banner"
                style={{
                  position: 'fixed',
                  bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
                  right: 'max(16px, env(safe-area-inset-right, 16px))',
                  left: 'auto',
                  maxWidth: 'min(calc(100vw - 32px), 420px)',
                  zIndex: 99999,
                  background:
                    toastNotification.type === 'error'
                      ? '#EF4444'
                      : toastNotification.type === 'warning'
                        ? '#D97706'
                        : toastNotification.type === 'info'
                          ? '#2563EB'
                          : '#15803D',
                  color: '#FFF',
                  padding: '14px 18px',
                  borderRadius: 16,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontFamily: 'var(--font-ui)',
                  fontWeight: 600,
                  fontSize: '0.92rem',
                  animation: 'slideUp 0.4s var(--ease-spring)',
                }}
              >
                {toastNotification.type === 'error' ? (
                  <AlertCircle size={20} style={{ flexShrink: 0 }} />
                ) : (
                  <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                )}
                <span>{toastNotification.message}</span>
              </div>
            )}

            <Navbar onOpenAIChat={() => setIsAIChatOpen(true)} />

            <main className={isDashboard ? 'lm-dashboard-offset' : 'lm-landing-offset'}>
              <Suspense fallback={<PortalSuspenseFallback />}>
                {activeRole === 'landing' && <LandingPage />}
                {activeRole === 'parent' && <ParentDashboard />}
                {activeRole === 'driver' && <DriverDashboard />}
                {activeRole === 'admin' && <AdminDashboard />}
              </Suspense>
            </main>

            {isAIChatOpen && (
              <Suspense fallback={null}>
                <AIChatDrawer isOpen={isAIChatOpen} onClose={() => setIsAIChatOpen(false)} />
              </Suspense>
            )}
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}

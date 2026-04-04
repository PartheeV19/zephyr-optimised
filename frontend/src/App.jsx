import { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Link } from 'react-router-dom';
import { FavoritesProvider } from './context/FavoritesContext';
import { WatchHistoryProvider } from './context/WatchHistoryContext';
import { QueueProvider } from './context/QueueContext';
import { ToastProvider } from './context/ToastContext';
import { VideosProvider } from './context/VideosContext';
import './context/ToastContext.css';
import SmoothScroll from './components/SmoothScroll';
import Preloader from './components/Preloader';
import Layout from './components/Layout';
import QueuePanel from './components/QueuePanel';
import ErrorBoundary from './components/ErrorBoundary';
import CommandPalette from './components/CommandPalette';
const Home = lazy(() => import('./pages/Home'));
const Stars = lazy(() => import('./pages/Stars'));
const Studios = lazy(() => import('./pages/Studios'));
const StudioDetail = lazy(() => import('./pages/StudioDetail'));
const ActorDetail = lazy(() => import('./pages/ActorDetail'));
const Player = lazy(() => import('./pages/Player'));
const Videos = lazy(() => import('./pages/Videos'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Search = lazy(() => import('./pages/Search'));
const History = lazy(() => import('./pages/History'));

function NotFound() {
    return (
        <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', minHeight: '60vh', gap: '16px',
            textAlign: 'center', padding: '2rem',
        }}>
            <div style={{ fontSize: '80px', lineHeight: 1 }}>404</div>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.2rem,3vw,2rem)', fontWeight: 700 }}>
                Page not found
            </h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '360px' }}>
                The page you're looking for doesn't exist.
            </p>
            <Link to="/" style={{
                padding: '10px 24px', borderRadius: '12px',
                background: 'linear-gradient(135deg, rgba(247,161,168,0.96), rgba(250,224,226,0.92))',
                color: 'white', fontWeight: 700, fontSize: '14px', textDecoration: 'none',
                boxShadow: '0 20px 40px rgba(247,161,168,0.22)',
            }}>Go Home</Link>
        </div>
    );
}

function RouteLoader() {
    return (
        <div style={{
            minHeight: '50vh',
            display: 'grid',
            placeItems: 'center',
            padding: '3rem 1.5rem',
        }}>
            <div style={{
                width: 'min(420px, 100%)',
                display: 'grid',
                gap: '14px',
                color: 'var(--text-secondary)',
            }}>
                <div style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '24px',
                    background: 'linear-gradient(135deg, rgba(247,161,168,0.28), rgba(250,224,226,0.24))',
                    border: '1px solid var(--border-light)',
                    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.24)',
                }} />
                <div style={{
                    width: '58%',
                    height: '14px',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.08)',
                }} />
                <div style={{
                    width: '100%',
                    height: '12px',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.05)',
                }} />
                <div style={{
                    width: '78%',
                    height: '12px',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.05)',
                }} />
            </div>
        </div>
    );
}

// ─── Routes (transitions handled inside Layout.jsx's AnimatePresence) ─────────
function AppRoutes() {
    return (
        <Routes>
            <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/stars" element={<Stars />} />
                <Route path="/videos" element={<Videos />} />
                <Route path="/favorites" element={<Favorites />} />
                <Route path="/history" element={<History />} />
                <Route path="/studios" element={<Studios />} />
                <Route path="/studio/:name" element={<StudioDetail />} />
                <Route path="/actor/:name" element={<ActorDetail />} />
                <Route path="/search" element={<Search />} />
                <Route path="/play/:studio/:actor/:filename" element={<Player />} />
                <Route path="*" element={<NotFound />} />
            </Route>
        </Routes>
    );
}

// ─── Command palette opener (global keyboard shortcut) ────────────────────────
function CommandPaletteController() {
    const [open, setOpen] = useState(false);
    const location = useLocation();

    // Close on navigation
    useEffect(() => { setOpen(false); }, [location.pathname]);

    useEffect(() => {
        const handleKey = (e) => {
            // Ctrl+K or Cmd+K → open
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                setOpen(prev => !prev);
                return;
            }
            // '/' outside inputs → open
            if (e.key === '/' &&
                document.activeElement?.tagName !== 'INPUT' &&
                document.activeElement?.tagName !== 'TEXTAREA' &&
                !open
            ) {
                e.preventDefault();
                setOpen(true);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [open]);

    return <CommandPalette open={open} onClose={() => setOpen(false)} />;
}

export default function App() {
    const alreadyShown = sessionStorage.getItem('preloaderShown');
    const [preloaderDone, setPreloaderDone] = useState(!!alreadyShown);

    const handlePreloaderComplete = useCallback(() => {
        setPreloaderDone(true);
        sessionStorage.setItem('preloaderShown', '1');
    }, []);

    return (
        <ErrorBoundary>
            <WatchHistoryProvider>
                <FavoritesProvider>
                    <QueueProvider>
                        <VideosProvider>
                            <ToastProvider>
                                {!preloaderDone && <Preloader onComplete={handlePreloaderComplete} />}
                                <SmoothScroll>
                                    <Router>
                                        <CommandPaletteController />
                                        <Suspense fallback={<RouteLoader />}>
                                            <AppRoutes />
                                        </Suspense>
                                        <QueuePanel />
                                    </Router>
                                </SmoothScroll>
                            </ToastProvider>
                        </VideosProvider>
                    </QueueProvider>
                </FavoritesProvider>
            </WatchHistoryProvider>
        </ErrorBoundary>
    );
}

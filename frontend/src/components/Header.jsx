import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import api, { getApiErrorMessage } from '../lib/apiClient';
import { AUTH_STATES, getAuthState, markAuthenticated, setAuthState } from '../lib/authState';

const THEME_KEY = 'ieh_theme';

let lastHeaderAuthCheckAt = 0;

export function initTheme() {
  const saved = window.sessionStorage.getItem(THEME_KEY);
  if (saved === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
}

export function toggleDarkMode() {
  const current = document.documentElement.getAttribute('data-theme');
  if (current === 'dark') {
    document.documentElement.removeAttribute('data-theme');
    window.sessionStorage.setItem(THEME_KEY, 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    window.sessionStorage.setItem(THEME_KEY, 'dark');
  }
  window.dispatchEvent(new CustomEvent('ieh:theme-changed'));
}

export default function Header() {
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    initTheme();
    setIsDark(document.documentElement.getAttribute('data-theme') === 'dark');
    const onTheme = () => setIsDark(document.documentElement.getAttribute('data-theme') === 'dark');
    window.addEventListener('ieh:theme-changed', onTheme);
    return () => window.removeEventListener('ieh:theme-changed', onTheme);
  }, []);

  const refreshAuth = async ({ force = false } = {}) => {
    const authState = getAuthState();
    if (!force && authState === AUTH_STATES.UNAUTHENTICATED) {
      setUser(null);
      setIsCheckingAuth(false);
      return;
    }

    setIsCheckingAuth(true);
    try {
      const res = await api.get('/api/auth/me');
      setUser(res?.data?.user || null);
      markAuthenticated();
    } catch (err) {
      if (err?.response?.status !== 401) {
        console.error(getApiErrorMessage(err, 'Failed to verify session.'));
      }
      setUser(null);
      setAuthState(AUTH_STATES.UNAUTHENTICATED);
    } finally {
      setIsCheckingAuth(false);
    }
  };

  useEffect(() => {
    const now = Date.now();
    if (now - lastHeaderAuthCheckAt < 800) {
      setIsCheckingAuth(false);
      return;
    }
    lastHeaderAuthCheckAt = now;
    refreshAuth();
    const handler = () => refreshAuth({ force: true });
    window.addEventListener('ieh:auth-changed', handler);
    return () => window.removeEventListener('ieh:auth-changed', handler);
  }, []);

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
      setUser(null);
      setAuthState(AUTH_STATES.UNAUTHENTICATED);
      navigate('/login');
    } catch (err) {
      console.error(getApiErrorMessage(err, 'Logout failed.'));
    }
  };

  return (
    <header className="liquid-glass-panel mx-4 mt-4 mb-2">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-xl font-bold text-sky-700">Interview Experience Hub</Link>
        </div>
        <nav className="flex items-center gap-4">
          {user ? (
            <>
              {user.role === 'admin' && <Link to="/admin" className="text-violet-700 hover:text-violet-900 font-medium text-sm">Admin Panel</Link>}
              <button
                onClick={toggleDarkMode}
                className="text-slate-700 hover:text-sky-700 p-1 rounded"
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                )}
              </button>
              <Link to="/help" className="text-slate-700 hover:text-sky-700 flex items-center gap-1">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                Help
              </Link>
              <Link to={user.role === 'student' ? '/student-dashboard' : user.role === 'interviewer' ? '/interviewer-dashboard' : '/admin'} className="text-slate-700 hover:text-sky-700">Dashboard</Link>
              <button onClick={handleLogout} className="text-slate-700 hover:text-rose-700">Logout</button>
            </>
          ) : (
            <>
              <button
                onClick={toggleDarkMode}
                className="text-slate-700 hover:text-sky-700 p-1 rounded"
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                )}
              </button>
              <Link to="/help" className="text-slate-700 hover:text-sky-700 flex items-center gap-1">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                Help
              </Link>
              <Link to="/login" className="text-slate-700 hover:text-sky-700">{isCheckingAuth ? 'Checking...' : 'Login'}</Link>
              <Link to="/register" className="bg-sky-600 text-white px-4 py-2 rounded-xl">Register</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

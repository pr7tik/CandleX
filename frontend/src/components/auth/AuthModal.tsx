import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LogOut } from 'lucide-react';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { resolveAvatarSrc } from '../../utils/avatars';

export function AuthModal() {
  const user = useLayoutStore((s) => s.user);
  const open = useLayoutStore((s) => s.authModalOpen);
  const initialMode = useLayoutStore((s) => s.authModalMode);
  const loading = useLayoutStore((s) => s.authLoading);
  const error = useLayoutStore((s) => s.authError);
  const setOpen = useLayoutStore((s) => s.setAuthModalOpen);
  const clearErrors = useLayoutStore((s) => s.clearErrors);
  const login = useLayoutStore((s) => s.login);
  const register = useLayoutStore((s) => s.register);
  const logout = useLayoutStore((s) => s.logout);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loginUserId, setLoginUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerUserId, setRegisterUserId] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');

  const loginInputRef = useRef<HTMLInputElement | null>(null);
  const registerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setMode('login');
      setLoginUserId('');
      setLoginPassword('');
      setRegisterUserId('');
      setRegisterPassword('');
      return;
    }

    setMode(initialMode);
    const focusTimer = window.setTimeout(() => {
      if (initialMode === 'register') {
        registerInputRef.current?.focus();
      } else {
        loginInputRef.current?.focus();
      }
    }, 120);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, initialMode, setOpen]);

  if (!open) return null;

  const handleClose = () => {
    setOpen(false);
  };

  const handleModeSwitch = (nextMode: 'login' | 'register') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    clearErrors();
    window.setTimeout(() => {
      if (nextMode === 'register') {
        registerInputRef.current?.focus();
      } else {
        loginInputRef.current?.focus();
      }
    }, 220);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = loginUserId.trim();
    if (!trimmed || !loginPassword) return;
    await login(trimmed, loginPassword);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = registerUserId.trim();
    if (!trimmed || !registerPassword) return;
    await register(trimmed, registerPassword);
  };

  const isSignup = mode === 'register';

  return (
    <div
      className="cx-auth-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or Sign up"
      data-testid="auth-modal-backdrop"
    >
      <div
        className="cx-auth-backdrop"
        onClick={handleClose}
        aria-hidden="true"
      />

      {user ? (
        <div
          data-testid="auth-modal"
          className="relative z-10 w-full max-w-md rounded-2xl border border-white/12 bg-[#0b0e15] p-6 text-[#d1d4dc] shadow-2xl"
        >
          <button
            type="button"
            className="cx-auth-close"
            onClick={handleClose}
            data-testid="auth-modal-close"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>

          <div className="cx-auth-form-head">
            <img src="/assets/candlex-logo.png" alt="CandleX" className="cx-auth-logo" draggable={false} />
            <h3>Account</h3>
            <p>Signed in to CandleX workspace.</p>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
            <img
              src={resolveAvatarSrc(user.avatarUrl)}
              alt={user.userId}
              className="h-10 w-10 rounded-full object-cover border border-white/15"
              draggable={false}
            />
            <div className="text-sm font-semibold text-white">{user.userId}</div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => {
                logout();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ef4444]/15 px-4 py-2 text-xs font-semibold text-[#ef4444] transition-colors hover:bg-[#ef4444]/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="auth-modal"
          className={`cx-auth-card${isSignup ? ' is-signup' : ''}`}
        >
          <button
            type="button"
            className="cx-auth-close"
            onClick={handleClose}
            data-testid="auth-modal-close"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>

          {/* Left Panel: Sign In Form */}
          <div className="cx-auth-panel cx-auth-panel--signin" aria-hidden={isSignup}>
            <form onSubmit={handleLoginSubmit} className="cx-auth-form">
              <div className="cx-auth-form-head">
                <img src="/assets/candlex-logo.png" alt="CandleX" className="cx-auth-logo" draggable={false} />
                <h3>Sign in</h3>
                <p>Access your saved layouts &amp; avatars.</p>
              </div>

              {error && !isSignup && (
                <div role="alert" data-testid="auth-error" className="cx-auth-error">
                  {error}
                </div>
              )}

              <label className="cx-auth-field">
                <span>Username</span>
                <input
                  ref={loginInputRef}
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_.-]+"
                  placeholder="Enter username"
                  autoComplete="username"
                  value={loginUserId}
                  onChange={(e) => setLoginUserId(e.target.value)}
                  tabIndex={isSignup ? -1 : 0}
                  data-testid={!isSignup ? 'auth-username-input' : undefined}
                />
              </label>

              <label className="cx-auth-field">
                <span>Password</span>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={128}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  tabIndex={isSignup ? -1 : 0}
                  data-testid={!isSignup ? 'auth-password-input' : undefined}
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                tabIndex={isSignup ? -1 : 0}
                data-testid={!isSignup ? 'auth-submit-button' : undefined}
                className="cx-auth-submit"
              >
                {loading && !isSignup ? 'Signing in...' : 'Sign in'}
              </button>

              <button
                type="button"
                onClick={() => handleModeSwitch('register')}
                tabIndex={isSignup ? -1 : 0}
                className="cx-auth-mobile-switch"
              >
                New here? <strong>Create account</strong>
              </button>
            </form>
          </div>

          {/* Right Panel: Sign Up Form */}
          <div className="cx-auth-panel cx-auth-panel--signup" aria-hidden={!isSignup}>
            <form onSubmit={handleRegisterSubmit} className="cx-auth-form">
              <div className="cx-auth-form-head">
                <img src="/assets/candlex-logo.png" alt="CandleX" className="cx-auth-logo" draggable={false} />
                <h3>Create account</h3>
                <p>Just a username &amp; password. No email.</p>
              </div>

              {error && isSignup && (
                <div role="alert" data-testid="auth-error" className="cx-auth-error">
                  {error}
                </div>
              )}

              <label className="cx-auth-field">
                <span>Username</span>
                <input
                  ref={registerInputRef}
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_.-]+"
                  placeholder="Choose a username"
                  autoComplete="username"
                  value={registerUserId}
                  onChange={(e) => setRegisterUserId(e.target.value)}
                  tabIndex={!isSignup ? -1 : 0}
                  data-testid={isSignup ? 'auth-username-input' : undefined}
                />
              </label>

              <label className="cx-auth-field">
                <span>Password</span>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={128}
                  placeholder="Minimum 4 characters"
                  autoComplete="new-password"
                  value={registerPassword}
                  onChange={(e) => setRegisterPassword(e.target.value)}
                  tabIndex={!isSignup ? -1 : 0}
                  data-testid={isSignup ? 'auth-password-input' : undefined}
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                tabIndex={!isSignup ? -1 : 0}
                data-testid={isSignup ? 'auth-submit-button' : undefined}
                className="cx-auth-submit"
              >
                {loading && isSignup ? 'Creating account...' : 'Sign up'}
              </button>

              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                tabIndex={!isSignup ? -1 : 0}
                className="cx-auth-mobile-switch"
              >
                Already have an account? <strong>Sign in</strong>
              </button>
            </form>
          </div>

          {/* Sliding Overlay Panel */}
          <div className="cx-auth-overlay-wrap" aria-hidden="false">
            <div className="cx-auth-overlay">
              <div className="cx-overlay-glow" aria-hidden="true" />

              <div className="cx-overlay-side">
                <img src="/assets/candlex-logo.png" alt="CandleX" className="cx-overlay-logo" draggable={false} />
                <h3>Welcome back</h3>
                <p>Already have an account? Slide back to sign in and restore your workspace.</p>
                <button
                  type="button"
                  className="cx-overlay-btn"
                  data-testid={isSignup ? 'auth-mode-toggle' : undefined}
                  onClick={() => handleModeSwitch('login')}
                >
                  Sign in
                </button>
              </div>

              <div className="cx-overlay-side">
                <img src="/assets/candlex-logo.png" alt="CandleX" className="cx-overlay-logo" draggable={false} />
                <h3>New to CandleX?</h3>
                <p>Create a simple username to save chart layouts, watchlists, and custom avatars.</p>
                <button
                  type="button"
                  className="cx-overlay-btn"
                  data-testid={!isSignup ? 'auth-mode-toggle' : undefined}
                  onClick={() => handleModeSwitch('register')}
                >
                  Sign up
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

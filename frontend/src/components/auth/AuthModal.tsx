import { useState, type FormEvent } from 'react';
import { LogOut, User, X } from 'lucide-react';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { resolveAvatarSrc } from '../../utils/avatars';

export function AuthModal() {
  const user = useLayoutStore((s) => s.user);
  const open = useLayoutStore((s) => s.authModalOpen);
  const loading = useLayoutStore((s) => s.authLoading);
  const error = useLayoutStore((s) => s.authError);
  const setOpen = useLayoutStore((s) => s.setAuthModalOpen);
  const login = useLayoutStore((s) => s.login);
  const register = useLayoutStore((s) => s.register);
  const logout = useLayoutStore((s) => s.logout);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await login(userId, password);
    } else {
      await register(userId, password);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-[#2a2e39] bg-[#131722] shadow-2xl text-[#d1d4dc]">
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-5 py-3.5">
          <div className="flex items-center gap-2 font-semibold text-white">
            <User className="h-4 w-4 text-[#2962ff]" />
            <span>{user ? 'CandleX Account' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-[#787b86] hover:bg-[#1e222d] hover:text-white"
            aria-label="Close account modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-[#2a2e39] bg-[#1e222d]/60 p-3.5">
              <img
                src={resolveAvatarSrc(user.avatarUrl)}
                alt={user.userId}
                className="h-10 w-10 rounded-full object-cover border border-[#2a2e39]"
              />
              <div className="text-sm font-semibold text-white">{user.userId}</div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ef4444]/15 px-3.5 py-2 text-xs font-semibold text-[#ef4444] hover:bg-[#ef4444]/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
            {error && (
              <div className="rounded-lg border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2 text-xs text-[#fca5a5]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1">Username</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="Enter username"
                className="w-full rounded-lg border border-[#2a2e39] bg-[#0b0e14] px-3 py-2 text-sm text-white outline-none focus:border-[#2962ff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9ca3af] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 4 characters"
                className="w-full rounded-lg border border-[#2a2e39] bg-[#0b0e14] px-3 py-2 text-sm text-white outline-none focus:border-[#2962ff]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#2962ff] py-2 text-sm font-semibold text-white hover:bg-[#1e53e5] disabled:opacity-50"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>

            <div className="pt-1 text-center text-xs text-[#787b86]">
              {mode === 'login' ? (
                <>
                  No account yet?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className="text-[#60a5fa] hover:underline"
                  >
                    Create account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="text-[#60a5fa] hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
